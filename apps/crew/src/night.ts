import { spawnSync } from "node:child_process";
import {
  appendFileSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
} from "node:fs";
import path from "node:path";
import { chatCompletionsModel, type ModelProvider } from "@future-agi/omega-core";
import { commandArgv, type LedgerState, openLedger, readReport, summary, survivors } from "@stakeout/core";
import { type CrewConfig, loadConfig, modelSettings } from "./config.js";
import { type PipelineContext, runMutant } from "./pipeline.js";
import { writeReport } from "./report.js";
import { SCRIPTED_WRITER, scriptedOpening, scriptedTriage } from "./scripted.js";

export interface NightOptions {
  target: string;
  /** Defaults to today's date (UTC). */
  night?: string;
  /** Work on only the first N survivors of the report. */
  maxMutants?: number;
  /** Scripted triage and the bundled fake writer: no network. */
  scripted?: boolean;
  /** Where `<night>/` folders are made. Defaults to `./runs`. */
  runsDir?: string;
  /** Replaces the triage model. */
  model?: ModelProvider;
  /** Writes the report's opening. A replaced triage model leaves the report without one. */
  reportModel?: ModelProvider;
  /** No mutant is started once the ledger's model cost has reached this. */
  budgetUsd?: number;
  /** Abort to stop after the current step. */
  signal?: AbortSignal;
  /** Also receives each log line. */
  onLog?: (line: string) => void;
}

export interface NightResult {
  nightDir: string;
  survivorsTotal: number;
  finished: number;
  totals: LedgerState["totals"];
  costUsd: number;
  /** Set when the night stopped on purpose before it was done. */
  stopped?: "budget" | "signal";
}

/** The night's mutation report, running Stryker first when the night has none yet. */
async function mutationReport(
  target: string,
  nightDir: string,
  config: CrewConfig,
  log: (line: string) => void,
  signal?: AbortSignal,
) {
  const copy = path.join(nightDir, "mutation.json");
  if (!existsSync(copy)) {
    const written = path.resolve(target, config.stryker.report);
    rmSync(written, { force: true });
    log(`mutator running ${config.stryker.command}`);
    const [command = "", ...args] = commandArgv(config.stryker.command);
    const run = spawnSync(command, args, { cwd: target, stdio: "inherit" });
    if (run.status !== 0 || !existsSync(written)) {
      // spawnSync held the event loop; let a pending signal arrive before blaming Stryker.
      await new Promise((done) => setImmediate(done));
      if (signal?.aborted) {
        return undefined;
      }
      throw new Error(`Stryker did not finish (${run.error?.message ?? `exit code ${run.status}`})`);
    }
    // Copy beside, then rename, so a stopped process leaves no half report.
    copyFileSync(written, `${copy}.tmp`);
    renameSync(`${copy}.tmp`, copy);
  }
  const json = JSON.parse(readFileSync(copy, "utf8"));
  return {
    report: readReport(json),
    testFiles: (json.testFiles ?? {}) as Record<string, { tests?: { id: string; name: string }[] }>,
  };
}

export async function runNight(options: NightOptions): Promise<NightResult> {
  const target = path.resolve(options.target);
  const night = options.night ?? new Date().toISOString().slice(0, 10);
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(night)) {
    throw new Error(`The night id ${JSON.stringify(night)} must be letters, digits, ".", "_" or "-"`);
  }
  const loaded = loadConfig(target);
  const config = options.scripted
    ? { ...loaded.config, writer: { ...loaded.config.writer, command: SCRIPTED_WRITER } }
    : loaded.config;

  let model = options.model;
  let price: PipelineContext["price"];
  let reportModel = options.reportModel;
  if (model === undefined && options.scripted) {
    model = scriptedTriage();
    reportModel ??= scriptedOpening();
  } else if (model === undefined) {
    const settings = modelSettings(process.env);
    model = chatCompletionsModel({
      id: "triage",
      baseUrl: settings.baseUrl,
      model: settings.triageModel,
      apiKey: settings.apiKey,
    });
    price = config.prices[settings.triageModel];
    reportModel ??= chatCompletionsModel({
      id: "opening",
      baseUrl: settings.baseUrl,
      model: settings.reportModel,
      apiKey: settings.apiKey,
    });
  }

  const nightDir = path.resolve(options.runsDir ?? "runs", night);
  mkdirSync(nightDir, { recursive: true });
  const log = (text: string) => {
    const line = `${new Date().toISOString().replace(/\.\d+Z$/, "Z")} ${text.replace(/\s*\n\s*/g, " ")}`;
    appendFileSync(path.join(nightDir, "night.log"), `${line}\n`);
    options.onLog?.(line);
  };
  const ledger = openLedger(nightDir, { warn: (message) => log(`warning: ${message}`) });
  const started = ledger.state.events.find((event) => event.type === "night_started");
  if (started && started.target !== target) {
    throw new Error(`Night ${night} belongs to ${started.target}; pick another --night`);
  }

  let stopped: NightResult["stopped"];
  const stop = (reason: "budget" | "signal", detail: string) => {
    stopped = reason;
    ledger.record({ type: "night_stopped", reason, detail });
    log(`stopped: ${detail}`);
  };
  const onSignal = "signal, rerun the same command to carry on";

  const mutation = await mutationReport(target, nightDir, config, log, options.signal);
  if (mutation === undefined) {
    stop("signal", onSignal);
    const { totals } = ledger.state;
    return { nightDir, survivorsTotal: 0, finished: 0, totals, costUsd: 0, stopped };
  }
  const { report, testFiles } = mutation;
  const all = survivors(report);
  const resumed = ledger.resume();
  if (resumed) {
    const flight = resumed.inFlight === null ? "no mutant" : `mutant ${resumed.inFlight}`;
    log(`resumed: ${resumed.finished} of ${all.length} done, ${flight} was in flight`);
  }
  if (!started) {
    const score = summary(report).score;
    ledger.record({
      type: "night_started",
      target,
      configHash: loaded.hash,
      survivorsTotal: all.length,
      ...(typeof score === "number" ? { scoreBefore: score } : {}),
    });
    log(`night ${night} started: ${all.length} survivors`);
  } else if (started.configHash !== loaded.hash) {
    log("warning: the config changed since the night started");
  }

  const spentUsd = () =>
    ledger.state.events.reduce((sum, event) => sum + ("costUsd" in event ? (event.costUsd ?? 0) : 0), 0);
  const context: PipelineContext = { target, nightDir, config, model, price, log, signal: options.signal };
  for (const survivor of all.slice(0, options.maxMutants ?? all.length)) {
    if (ledger.isFinished(survivor.id)) {
      continue;
    }
    await new Promise((done) => setImmediate(done));
    if (options.signal?.aborted) {
      stop("signal", onSignal);
      break;
    }
    const { budgetUsd } = options;
    if (budgetUsd !== undefined && spentUsd() >= budgetUsd) {
      stop("budget", `budget $${spentUsd().toFixed(4)} of $${budgetUsd.toFixed(4)} spent`);
      break;
    }
    const inFlight = ledger.state.inFlight === survivor.id;
    if (!inFlight) {
      ledger.record({ type: "mutant_started", mutantId: survivor.id });
    }
    const source = report.files[survivor.file]?.source ?? "";
    const tests = Object.entries(testFiles).flatMap(([file, entry]) =>
      (entry.tests ?? [])
        .filter((test) => survivor.coveredBy.includes(test.id))
        .map((test) => ({ file, name: test.name })),
    );
    const began = performance.now();
    let outcome: Awaited<ReturnType<typeof runMutant>>;
    try {
      outcome = await runMutant(context, survivor, source, tests, inFlight);
    } catch (error) {
      log(`mutant ${survivor.id} failed, night stopped: ${(error as Error).message}`);
      throw error;
    }
    if (outcome.kind === "stopped") {
      stop("signal", onSignal);
      break;
    }
    const { costUsd } = outcome;
    if (outcome.kind === "judged") {
      const { kind: _, ...judged } = outcome;
      const durationMs = Math.round(performance.now() - began);
      ledger.record({ type: "mutant_judged", mutantId: survivor.id, ...judged, durationMs });
      log(`mutant ${survivor.id} judged: ${outcome.verdict}`);
    } else {
      const { reason, harmless } = outcome;
      ledger.record({ type: "mutant_skipped", mutantId: survivor.id, reason, harmless, costUsd });
      log(`mutant ${survivor.id} skipped: ${reason}`);
    }
  }

  const done = all.every((survivor) => ledger.isFinished(survivor.id));
  // A run cut short by --max-mutants says so, or the next one would read as following a crash.
  const last = ledger.state.events.at(-1)?.type;
  if (!done && !stopped && (last === "mutant_judged" || last === "mutant_skipped")) {
    const detail = `reached --max-mutants ${options.maxMutants}`;
    ledger.record({ type: "night_stopped", reason: "limit", detail });
    log(`stopped: ${detail}`);
  }
  if (done && !ledger.state.events.some((event) => event.type === "night_finished")) {
    ledger.record({ type: "night_finished" });
    log("night finished");
  }
  try {
    // A stopping night skips the opening, so it does not wait on a model.
    await writeReport(nightDir, { model: stopped === "signal" ? undefined : reportModel, log });
  } catch (error) {
    log(`warning: the report failed: ${(error as Error).message}`);
  }
  return {
    nightDir,
    survivorsTotal: all.length,
    finished: ledger.state.finished.size,
    totals: ledger.state.totals,
    costUsd: spentUsd(),
    stopped,
  };
}

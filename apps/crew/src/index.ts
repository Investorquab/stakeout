import { realpathSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { chatCompletionsModel, type ModelProvider } from "@future-agi/omega-core";
import { VERSION } from "@stakeout/core";
import { budgetFromEnv, modelSettings } from "./config.js";
import { runGate } from "./gate.js";
import { type NightOptions, runNight } from "./night.js";
import { writeReport } from "./report.js";
import { scriptedOpening } from "./scripted.js";

export const USAGE = [
  "usage: stakeout night --target <dir> [--night <id>] [--max-mutants N] [--budget <usd>] [--scripted]",
  "       stakeout report --night <id> [--scripted]",
  "       stakeout gate --night <id> --target <package dir> [--moved-from <path>] [--dry-run]",
].join("\n");

export function banner(): string {
  return `stakeout ${VERSION}`;
}

export type Command =
  | { command: "night"; options: NightOptions }
  | { command: "report"; night: string; scripted: boolean }
  | { command: "gate"; night: string; target: string; movedFrom?: string; dryRun: boolean };

/** The command and its options; throws with the usage lines on anything else. */
export function parseCli(argv: string[], env: NodeJS.ProcessEnv = process.env): Command {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      target: { type: "string" },
      night: { type: "string" },
      "max-mutants": { type: "string" },
      scripted: { type: "boolean" },
      budget: { type: "string" },
      "dry-run": { type: "boolean" },
      "moved-from": { type: "string" },
    },
  });
  if (positionals.length === 1 && positionals[0] === "gate" && values.night && values.target) {
    const { night, target } = values;
    const movedFrom = values["moved-from"];
    return { command: "gate", night, target, movedFrom, dryRun: values["dry-run"] ?? false };
  }
  // Only the gate has these: a night or report must not take a dry run for one.
  if (values["dry-run"] || values["moved-from"] !== undefined) {
    throw new Error(USAGE);
  }
  if (positionals.length === 1 && positionals[0] === "report" && values.night) {
    return { command: "report", night: values.night, scripted: values.scripted ?? false };
  }
  if (positionals.length !== 1 || positionals[0] !== "night" || !values.target) {
    throw new Error(USAGE);
  }
  const max = values["max-mutants"] === undefined ? undefined : Number(values["max-mutants"]);
  if (max !== undefined && (!Number.isInteger(max) || max < 1)) {
    throw new Error(`--max-mutants must be a positive integer\n${USAGE}`);
  }
  let budgetUsd: number | undefined;
  if (values.budget === undefined) {
    budgetUsd = budgetFromEnv(env);
  } else {
    budgetUsd = Number(values.budget);
    if (values.budget.trim() === "" || !Number.isFinite(budgetUsd) || budgetUsd < 0) {
      throw new Error(`--budget must be a number of US dollars\n${USAGE}`);
    }
  }
  const { target, night, scripted } = values;
  return { command: "night", options: { target, night, maxMutants: max, scripted, budgetUsd } };
}

/** The report's opening model, or none when no model is set up. */
function openingModel(scripted: boolean): ModelProvider | undefined {
  if (scripted) {
    return scriptedOpening();
  }
  try {
    const { baseUrl, apiKey, reportModel } = modelSettings(process.env);
    return chatCompletionsModel({ id: "opening", baseUrl, model: reportModel, apiKey });
  } catch {
    return undefined;
  }
}

function isMain(): boolean {
  const entry = process.argv[1];
  if (entry === undefined) {
    return false;
  }
  try {
    return realpathSync(entry) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

async function main(argv: string[]): Promise<void> {
  if (argv.length === 0) {
    console.log(`${banner()}\n${USAGE}`);
    return;
  }
  const cli = parseCli(argv);
  const onLog = (line: string) => console.log(line);
  if (cli.command === "report") {
    // The same folder a night of that id uses.
    const nightDir = path.resolve("runs", cli.night);
    await writeReport(nightDir, { model: openingModel(cli.scripted), log: onLog });
    return;
  }
  if (cli.command === "gate") {
    const { night, target, movedFrom, dryRun } = cli;
    const record = await runGate({ night, target, movedFrom, dryRun, log: onLog });
    if (record?.stopped !== undefined && record.dropped.length > 0) {
      process.exitCode = 1;
    }
    if (record !== undefined) {
      console.log(`to show this in the report: stakeout report --night ${cli.night}`);
    }
    return;
  }
  const stopping = new AbortController();
  const stop = () => {
    if (!stopping.signal.aborted) {
      console.log("stopping after the current step");
      stopping.abort();
    }
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  const result = await runNight({ ...cli.options, signal: stopping.signal, onLog });
  const { kept, refused, skipped } = result.totals;
  console.log(
    `${result.finished} of ${result.survivorsTotal} survivors done: ${kept} kept, ${refused} refused, ${skipped} skipped, $${result.costUsd.toFixed(4)}. See ${result.nightDir}`,
  );
}

if (isMain()) {
  main(process.argv.slice(2)).catch((error: Error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

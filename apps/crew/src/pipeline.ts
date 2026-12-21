import { createHash } from "node:crypto";
import {
  copyFileSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  type AgentWorkflowCheckpoint,
  AgentWorkflowRunner,
  agentStep,
  CommandSubagentRunner,
  createShellSubagentProfile,
  defineWorkflow,
  inputStep,
  LocalSandbox,
  type ModelProvider,
  OmegaRuntime,
  outputStep,
  ProviderRegistry,
  ToolRegistry,
  tool,
  toolStep,
  workflowEdge,
} from "@future-agi/omega-core";
import {
  type CrewRefusalCode,
  globToRegExp,
  judgeTest,
  lastLines,
  mutantDiff,
  type RefusalCode,
  type Survivor,
  type Verdict,
} from "@stakeout/core";
import { type CrewConfig, type ModelPrice, writerArgv } from "./config.js";

/** One Omega workflow per survivor: triage, then up to two rounds of test writer and referee. */

export const WRITER_ATTEMPTS = 2;

/** A test a covering run of the report names. */
export interface CoveringTest {
  file: string;
  name: string;
}

export interface PipelineContext {
  target: string;
  nightDir: string;
  config: CrewConfig;
  /** The triage model. */
  model: ModelProvider;
  /** Price of the triage model, for servers that report no cost. */
  price?: ModelPrice;
  log: (line: string) => void;
  /** Aborted when the night should stop: the current step finishes and no other starts. */
  signal?: AbortSignal;
}

export type MutantOutcome = { costUsd: number } & (
  | {
      kind: "judged";
      verdict: Verdict;
      code?: RefusalCode | CrewRefusalCode;
      reason?: string;
      testFile?: string;
      attempts: number;
    }
  | { kind: "skipped"; reason: string; harmless: boolean }
  /** Stopped between steps; the checkpoint carries it on. */
  | { kind: "stopped" }
);

interface Triage {
  next: "write" | "retry" | "done";
  decision?: "write" | "harmless" | "skip";
  reason: string;
  hint: string;
}

interface Written {
  attempt: number;
  test?: { path: string; content: string };
  /** Set when the writer broke the rules and there is nothing to judge. */
  broke?: string;
}

interface Judged {
  next: "retry" | "done";
  verdict: Verdict;
  code?: RefusalCode | CrewRefusalCode;
  reason: string;
  output: string;
  testFile?: string;
  attempts: number;
}

export function fileName(mutantId: string): string {
  return mutantId.replace(/[^A-Za-z0-9_-]/g, "_");
}

export function checkpointFile(nightDir: string, mutantId: string): string {
  return path.join(nightDir, "checkpoints", `${fileName(mutantId)}.json`);
}

function writeAtomic(file: string, text: string): void {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(`${file}.tmp`, text);
  renameSync(`${file}.tmp`, file);
}

/** The checkpoint and the model cost spent up to it, or undefined when there is none to read. */
function readCheckpoint(file: string): { checkpoint: AgentWorkflowCheckpoint; costUsd: number } | undefined {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return undefined;
  }
}

/** The lines of the function holding `line`, found by indentation; nearby lines if there is none. */
export function functionAround(source: string, line: number): string {
  const lines = source.split("\n");
  const opens = /\bfunction\b|=>\s*\{\s*$|^\s*(async\s+)?[\w$]+\s*\([^)]*\)[^;{]*\{\s*$/;
  const control = /^\s*(}\s*)?(if|else|for|while|switch|catch)\b/;
  for (let start = line - 1; start >= 0; start--) {
    const head = lines[start] ?? "";
    if (opens.test(head) && !control.test(head)) {
      const indent = head.length - head.trimStart().length;
      const close = new RegExp(`^\\s{0,${indent}}}`);
      const end = lines.findIndex((text, i) => i > start && close.test(text));
      if (end >= line - 1) {
        return lines.slice(start, end + 1).join("\n");
      }
    }
  }
  return lines.slice(Math.max(0, line - 10), line + 10).join("\n");
}

const TRIAGE_INSTRUCTIONS = `You triage one surviving mutant from a mutation testing run: a change to the code that no test noticed.
Answer with one JSON object and nothing else: {"decision":"write"|"harmless"|"skip","reason":string,"hint":string}
"write": a test can tell the mutant from the real code; "hint" says what to assert.
"harmless": an equivalent mutant whose behaviour cannot differ; "reason" must say why.
"skip": not worth a test; "reason" says why.`;

function triagePrompt(survivor: Survivor, source: string, tests: CoveringTest[]): string {
  return [
    `Mutant key: ${survivor.file}:${survivor.location.start.line} ${JSON.stringify(survivor.replacement)}`,
    `Mutator: ${survivor.mutator}`,
    "",
    mutantDiff(survivor.file, source, survivor),
    "",
    "The function around it:",
    functionAround(source, survivor.location.start.line),
    "",
    "Tests that run this code:",
    ...(tests.length > 0 ? tests.map((t) => `- ${t.file}: ${t.name}`) : ["- none"]),
  ].join("\n");
}

function parseTriage(text: string): Omit<Triage, "next"> | undefined {
  // String methods, not regexes: `\s*` before an anchor backtracks super-linearly.
  let body = text.trim();
  if (body.startsWith("```")) {
    body = body.slice(body.startsWith("```json") ? 7 : 3).trimStart();
  }
  if (body.endsWith("```")) {
    body = body.slice(0, -3).trimEnd();
  }
  try {
    const { decision, reason, hint } = JSON.parse(body);
    if (!["write", "harmless", "skip"].includes(decision) || typeof reason !== "string") {
      return undefined;
    }
    if (decision === "harmless" && reason.trim() === "") {
      return undefined;
    }
    return { decision, reason, hint: typeof hint === "string" ? hint : "" };
  } catch {
    return undefined;
  }
}

const SKIP_DIRS = new Set([".git", ".stryker-tmp", ".tirion", "coverage", "reports"]);

/** Copies the project, linking node_modules instead of copying it. */
function copyProject(from: string, to: string, skip: string, top = true): void {
  for (const entry of readdirSync(from, { withFileTypes: true })) {
    const source = path.join(from, entry.name);
    const target = path.join(to, entry.name);
    if ((top && SKIP_DIRS.has(entry.name)) || source === skip) {
      continue;
    }
    if (entry.name === "node_modules") {
      symlinkSync(source, target, "junction");
    } else if (entry.isSymbolicLink()) {
      symlinkSync(readlinkSync(source), target);
    } else if (entry.isDirectory()) {
      mkdirSync(target);
      copyProject(source, target, skip, false);
    } else if (entry.isFile()) {
      copyFileSync(source, target);
    }
  }
}

/** Every file of a scratch copy by relative path, with a hash of its content. */
function snapshot(root: string, dir = "", found = new Map<string, string>()): Map<string, string> {
  for (const entry of readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const relative = dir === "" ? entry.name : `${dir}/${entry.name}`;
    if (entry.name === "node_modules" || (dir === "" && SKIP_DIRS.has(entry.name))) {
      continue;
    }
    const full = path.join(root, relative);
    if (entry.isDirectory()) {
      snapshot(root, relative, found);
    } else if (lstatSync(full).isSymbolicLink()) {
      found.set(relative, `link:${readlinkSync(full)}`);
    } else {
      found.set(relative, createHash("sha256").update(readFileSync(full)).digest("hex"));
    }
  }
  return found;
}

/**
 * The writer's cost, from the last line of its output that is Tirion's `session_usage` record
 * or JSON with a numeric `costUsd`; 0 when no line is either.
 */
export function reportedCost(stdout: string): number {
  for (const line of stdout.split("\n").reverse()) {
    try {
      const record = JSON.parse(line);
      const cost =
        record.type === "session_usage" ? record.data?.cost?.estimated_usd_micros / 1e6 : record.costUsd;
      if (typeof cost === "number" && cost >= 0) {
        return cost;
      }
    } catch {
      // Not a JSON line.
    }
  }
  return 0;
}

interface TaskInput {
  survivor: Survivor;
  source: string;
  testFiles: string[];
  hint: string;
  previous?: Judged;
}

function taskText(context: PipelineContext, task: TaskInput): string {
  const { survivor, source, testFiles, previous } = task;
  const tests = testFiles.flatMap((file) => {
    try {
      return [`--- ${file} ---`, readFileSync(path.join(context.target, file), "utf8")];
    } catch {
      return [];
    }
  });
  return [
    "Write a test that catches the mutant below: it must pass on the real code and fail with the mutant applied.",
    `Create exactly ONE new test file matching ${context.config.tests.globs.join(", ")}.`,
    "Do not change, delete or create any other file.",
    "",
    `Night: ${path.basename(context.nightDir)}`,
    `Mutant id: ${survivor.id}`,
    `Mutant key: ${survivor.file}:${survivor.location.start.line} ${JSON.stringify(survivor.replacement)}`,
    `Hint: ${task.hint}`,
    "",
    mutantDiff(survivor.file, source, survivor),
    "",
    `--- ${survivor.file} ---`,
    source,
    ...tests,
    ...(previous === undefined
      ? []
      : ["", "Your previous test was refused:", previous.reason, previous.output]),
  ].join("\n");
}

async function runWriter(
  context: PipelineContext,
  task: TaskInput,
  attempt: number,
): Promise<Written & { costUsd: number; seconds: number; failed: boolean }> {
  const { config, target, nightDir } = context;
  const taskFile = path.resolve(nightDir, "tasks", `${fileName(task.survivor.id)}-${attempt}.md`);
  const text = taskText(context, task);
  writeAtomic(taskFile, text);
  const scratch = mkdtempSync(path.join(tmpdir(), "stakeout-writer-"));
  try {
    copyProject(target, scratch, path.resolve(nightDir, ".."));
    const before = snapshot(scratch);
    const [command = "", ...args] = writerArgv(config.writer.command, taskFile, process.env);
    const env: Record<string, string> = {};
    for (const name of ["PATH", "HOME", "TMPDIR", "TEMP", "TMP", ...config.writer.passEnv]) {
      const value = process.env[name];
      if (value !== undefined) {
        env[name] = value;
      }
    }
    Object.assign(env, config.writer.env);
    const run = await new CommandSubagentRunner().run({
      task: `Write a test for mutant ${task.survivor.id}`,
      profile: createShellSubagentProfile({
        id: "test-writer",
        name: "Test Writer",
        command,
        args,
        timeoutMs: config.writer.timeoutMs,
        env,
      }),
      sandbox: new LocalSandbox({ mode: "local", root: scratch, inheritEnv: false }),
      cwd: scratch,
      stdin: text,
    });
    const after = snapshot(scratch);
    const added = [...after.keys()].filter((file) => !before.has(file));
    const changed = [...before].filter(([file, hash]) => after.get(file) !== hash).map(([file]) => file);
    const base = {
      attempt,
      costUsd: reportedCost(run.stdout),
      seconds: run.durationMs / 1000,
      failed: run.exitCode !== 0,
    };
    const [file] = added;
    const problem =
      changed.length > 0
        ? `changed or deleted ${changed.join(", ")}`
        : file === undefined || added.length > 1
          ? `created ${added.length} new files${added.length > 0 ? ` (${added.join(", ")})` : ""}`
          : !config.tests.globs.some((glob) => globToRegExp(glob).test(file))
            ? `created ${file}, which is not a test file`
            : after.get(file)?.startsWith("link:")
              ? `created a link, ${file}`
              : undefined;
    if (problem !== undefined || file === undefined) {
      const failed = run.exitCode === 0 ? "" : ` (exit code ${run.exitCode}: ${lastLines(run.stderr, 3)})`;
      return { ...base, broke: `The test writer ${problem}${failed}.` };
    }
    return { ...base, test: { path: file, content: readFileSync(path.join(scratch, file), "utf8") } };
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

/** Warns that the triage model's cost is not counted, once per night, reruns included. */
function warnUnpriced({ nightDir, log }: PipelineContext): void {
  try {
    writeFileSync(path.join(nightDir, "unpriced-warned"), "", { flag: "wx" });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") {
      return;
    }
    throw error;
  }
  log(
    'warning: the triage model reports no cost and has no entry in the config "prices" table; its cost counts as $0',
  );
}

/**
 * Runs the workflow for one survivor, or carries it on from its checkpoint when `resume` is set.
 * Throws when a step fails; the checkpoint stays, so a rerun retries that step.
 */
export async function runMutant(
  context: PipelineContext,
  survivor: Survivor,
  source: string,
  tests: CoveringTest[],
  resume: boolean,
): Promise<MutantOutcome> {
  const { config } = context;
  const file = checkpointFile(context.nightDir, survivor.id);
  if (!resume) {
    rmSync(file, { force: true });
  }
  let saved = readCheckpoint(file);
  let costUsd = saved?.costUsd ?? 0;

  const label = `mutant ${survivor.id} ${path.basename(survivor.file)}:${survivor.location.start.line} ${survivor.mutator} `;
  const log = (text: string) => context.log(`${label} ${text}`);

  let halted = false;
  const stopRequested = async () => {
    // A signal is only delivered between turns of the event loop.
    await new Promise((done) => setImmediate(done));
    return context.signal?.aborted === true;
  };
  const halt = (): never => {
    halted = true;
    throw new Error("the night is stopping");
  };

  // Count the triage model's cost as it is spent; each checkpoint saves the sum so far.
  const inner = context.model;
  const model: ModelProvider = {
    id: inner.id,
    supports: inner.supports,
    generate: async (request) => {
      if (await stopRequested()) {
        halt();
      }
      const response = await inner.generate(request);
      const usage = response.usage;
      if (usage?.providerReportedCost === undefined && context.price === undefined) {
        warnUnpriced(context);
      }
      costUsd +=
        usage?.providerReportedCost ??
        ((usage?.inputTokens ?? 0) * (context.price?.inputPerMillionUsd ?? 0) +
          (usage?.outputTokens ?? 0) * (context.price?.outputPerMillionUsd ?? 0)) /
          1_000_000;
      return response;
    },
  };

  type Nodes = Record<string, { content: unknown } | undefined>;
  const content = <T>(nodes: Nodes, id: string) => nodes[id]?.content as T | undefined;
  const anyObject = { type: "object" as const, additionalProperties: true };
  const tools = new ToolRegistry();
  const register = (name: string, execute: (nodes: Nodes) => object | Promise<object>) =>
    tools.register(
      tool({
        name,
        description: name,
        inputSchema: anyObject,
        execute: async (args) => JSON.parse(JSON.stringify(await execute(args as unknown as Nodes))),
      }),
    );

  const parse = (attempt: 1 | 2) =>
    register(`parse${attempt}`, (nodes): Triage => {
      const answer = parseTriage(String((nodes[`triage${attempt}`] as { content?: unknown })?.content));
      if (answer === undefined) {
        log(`triage answer is not valid JSON${attempt === 1 ? ", retrying" : ""}`);
        return { next: attempt === 1 ? "retry" : "done", reason: "triage unreadable", hint: "" };
      }
      log(`triage=${answer.decision}`);
      return { ...answer, next: answer.decision === "write" ? "write" : "done" };
    });
  parse(1);
  parse(2);

  for (let attempt = 1; attempt <= WRITER_ATTEMPTS; attempt++) {
    register(`write${attempt}`, async (nodes) => {
      const triage = content<Triage>(nodes, "parse2") ?? content<Triage>(nodes, "parse1");
      if (await stopRequested()) {
        halt();
      }
      log(`writer attempt ${attempt} started`);
      const testFiles = [...new Set(tests.map((t) => t.file))];
      const previous = content<Judged>(nodes, `referee${attempt - 1}`);
      const task = { survivor, source, testFiles, hint: triage?.hint ?? "", previous };
      const { costUsd: spent, seconds, failed, ...written } = await runWriter(context, task, attempt);
      costUsd += spent;
      // Ctrl-C also reaches the writer's process: its failure then says nothing about its test.
      if (failed && written.broke !== undefined && (await stopRequested())) {
        halt();
      }
      log(
        `writer attempt ${attempt} ${written.broke ?? `wrote ${written.test?.path}`} (${seconds.toFixed(1)}s)`,
      );
      return written;
    });
    register(`referee${attempt}`, async (nodes): Promise<Judged> => {
      const written = content<Written>(nodes, `write${attempt}`);
      if (written === undefined) {
        throw new Error(`The writer step of attempt ${attempt} left no result`);
      }
      const next = attempt < WRITER_ATTEMPTS ? "retry" : "done";
      if (written.test === undefined) {
        log("referee=refused writer_broke_rules");
        const reason = written.broke ?? "The test writer wrote no test.";
        return {
          next,
          verdict: "refused",
          code: "writer_broke_rules",
          reason,
          output: "",
          attempts: attempt,
        };
      }
      if (await stopRequested()) {
        halt();
      }
      const started = performance.now();
      const result = await judgeTest(context.target, survivor, written.test, {
        fileCommand: config.tests.fileCommand,
        suiteCommand: config.tests.suiteCommand,
        testGlobs: config.tests.globs,
        runs: config.referee.runs,
        timeoutMs: config.referee.timeoutMs,
      });
      // A signal may have killed the test runs too, so only a kept verdict counts while stopping.
      if (result.verdict !== "kept" && (await stopRequested())) {
        halt();
      }
      const seconds = ((performance.now() - started) / 1000).toFixed(1);
      log(`referee=${result.verdict}${result.code ? ` ${result.code}` : ""} (${seconds}s)`);
      if (result.verdict === "kept") {
        const kept = path.join(context.nightDir, "kept", fileName(survivor.id), written.test.path);
        writeAtomic(kept, written.test.content);
      }
      return {
        next: result.verdict === "kept" ? "done" : next,
        verdict: result.verdict,
        code: result.code,
        reason: result.reason,
        output: result.output,
        testFile: written.test.path,
        attempts: attempt,
      };
    });
  }

  const spec = {
    id: "triage",
    name: "Triage",
    instructions: TRIAGE_INSTRUCTIONS,
    model: model.id,
    tools: [],
  };
  const prompt = triagePrompt(survivor, source, tests);
  const call = (name: string) => toolStep(name, name, { inputFrom: "nodes" });
  const when = (value: string) => ({ condition: { path: "output.content.next", equals: value } });
  const workflow = defineWorkflow({
    id: "mutant",
    name: "mutant",
    steps: [
      inputStep(),
      agentStep("triage1", spec, { input: prompt }),
      call("parse1"),
      agentStep("triage2", spec, {
        input: `${prompt}\n\nYour previous answer was not valid JSON. Answer with the JSON object only.`,
      }),
      call("parse2"),
      call("write1"),
      call("referee1"),
      call("write2"),
      call("referee2"),
      outputStep("final", { inputFrom: "input" }),
    ],
    edges: [
      workflowEdge("input", "triage1"),
      workflowEdge("triage1", "parse1"),
      workflowEdge("parse1", "triage2", when("retry")),
      workflowEdge("triage2", "parse2"),
      workflowEdge("parse1", "write1", when("write")),
      workflowEdge("parse2", "write1", when("write")),
      workflowEdge("parse1", "final", when("done")),
      workflowEdge("parse2", "final", when("done")),
      workflowEdge("write1", "referee1"),
      workflowEdge("referee1", "write2", when("retry")),
      workflowEdge("referee1", "final", when("done")),
      workflowEdge("write2", "referee2"),
      workflowEdge("referee2", "final"),
    ],
  }).workflow;

  const runner = new AgentWorkflowRunner({
    runtime: new OmegaRuntime({ tools, providers: new ProviderRegistry().register(model) }),
    agents: [spec],
    onEvent: (event) => {
      if (event.kind === "workflow.checkpointed") {
        writeAtomic(file, JSON.stringify({ checkpoint: event.checkpoint, costUsd }));
      }
    },
  });

  let run: Awaited<ReturnType<typeof runner.run>> | undefined;
  if (saved !== undefined) {
    try {
      run = await runner.resume(workflow, { input: {} }, { checkpoint: saved.checkpoint });
      log("resumed from its checkpoint");
    } catch (error) {
      log(`checkpoint not usable, starting over (${(error as Error).message})`);
      saved = undefined;
    }
  }
  run ??= await runner.run(workflow, { input: {} });
  if (halted) {
    return { kind: "stopped", costUsd };
  }
  if (run.status !== "succeeded") {
    const failed = run.steps.find((step) => step.status === "failed");
    const why = JSON.stringify(failed?.toolResult?.content ?? failed?.output ?? null);
    throw new Error(`Mutant ${survivor.id}: the workflow ${run.status} at ${failed?.nodeId}: ${why}`);
  }

  const results = new Map<string, unknown>();
  for (const step of run.steps) {
    if (step.status === "succeeded" && step.kind === "tool") {
      results.set(step.nodeId, (step.output as unknown as { content: unknown }).content);
    }
  }
  const judged = (results.get("referee2") ?? results.get("referee1")) as Judged | undefined;
  if (judged !== undefined) {
    const { verdict, code, reason, testFile, attempts } = judged;
    const refusal = verdict === "kept" ? {} : { code, reason };
    return { kind: "judged", verdict, ...refusal, testFile, attempts, costUsd };
  }
  const triage = (results.get("parse2") ?? results.get("parse1")) as Triage | undefined;
  if (triage === undefined || triage.next !== "done") {
    throw new Error(`Mutant ${survivor.id}: the workflow ended without a result`);
  }
  const reason =
    triage.decision === undefined
      ? "triage unreadable"
      : `triage: ${triage.decision === "harmless" ? "harmless: " : ""}${triage.reason}`;
  return { kind: "skipped", reason, harmless: triage.decision === "harmless", costUsd };
}

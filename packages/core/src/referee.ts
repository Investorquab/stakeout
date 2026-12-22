import { spawn } from "node:child_process";
import {
  copyFileSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { applyMutant, sliceLocation } from "./mutant.js";
import type { Survivor } from "./stryker.js";

/**
 * The referee decides, without a model, whether a proposed test is kept: it must pass on
 * the real code every time, fail on the mutant, and leave the whole suite passing.
 */

export const DEFAULT_TEST_GLOBS: readonly string[] = ["test/**/*.test.{js,ts,mjs}", "**/*.test.{js,ts}"];
export const DEFAULT_FILE_COMMAND = "npx vitest run {file}";
export const DEFAULT_SUITE_COMMAND = "npx vitest run";

export const REFUSAL_CODES = [
  "outside_test_files",
  "fails_on_real_code",
  "flaky_on_real_code",
  "does_not_catch_mutant",
  "timed_out",
  "breaks_suite",
] as const;

export type RefusalCode = (typeof REFUSAL_CODES)[number];
export type Verdict = "kept" | "refused";
export type RefereeStep = "path_guard" | "copy" | "real_code" | "mutant" | "suite";

/** A test file a model (or anyone) proposes, relative to the project. */
export interface ProposedTest {
  path: string;
  content: string;
}

export interface RefereeOptions {
  /** Runs one test file; `{file}` becomes the test path, as one argument. */
  fileCommand?: string;
  /** Runs the whole suite. */
  suiteCommand?: string;
  /** Runs on the real code; all must pass. Defaults to 3. */
  runs?: number;
  /** Timeout per run in milliseconds. Defaults to 60 000. */
  timeoutMs?: number;
  /** Globs (relative to the project) a test path must match. */
  testGlobs?: readonly string[];
  /** Where scratch copies are made. Defaults to the system temp directory. */
  scratchRoot?: string;
  /**
   * The folder to copy, as a path from the project: the project itself (the default, `"."`) or a
   * folder above it. Commands still run in the project's place inside the copy.
   */
  workspaceRoot?: string;
  /** Folders that are never copied, such as the one holding the nights' records. */
  exclude?: readonly string[];
  /** Environment for the commands. Defaults to this process's environment. */
  env?: NodeJS.ProcessEnv;
}

export interface RefereeResult {
  verdict: Verdict;
  /** Why the test was refused; absent when it is kept. */
  code?: RefusalCode;
  /** One line for people. */
  reason: string;
  /** Wall time of each step that ran, in milliseconds. */
  durationsMs: Partial<Record<RefereeStep, number>>;
  /** The last 40 lines of output of the step that decided the verdict. */
  output: string;
}

/** Top-level entries of the project and of the workspace that are never copied into the scratch copy. */
const NOT_COPIED = new Set(["reports", ".stryker-tmp", ".git", "coverage"]);
/** Never copied at any depth: a workspace has these in its other packages too. */
const NOT_COPIED_ANYWHERE = new Set([".stryker-tmp", ".git"]);
/** Kept per run, so a chatty test cannot fill memory. */
const MAX_OUTPUT_CHARS = 256 * 1024;
/** How long to wait for output to drain after the command itself exits. */
const DRAIN_MS = 2000;
const OUTPUT_LINES = 40;

/** Converts a glob with `**`, `*`, `?` and `{a,b}` to an anchored regular expression over `/` paths. */
export function globToRegExp(glob: string): RegExp {
  let pattern = "";
  let braces = 0;
  for (let i = 0; i < glob.length; i++) {
    const char = glob.charAt(i);
    if (char === "*" && glob.charAt(i + 1) === "*") {
      i++;
      if (glob.charAt(i + 1) === "/") {
        i++;
        pattern += "(?:[^/]*/)*";
      } else {
        pattern += ".*";
      }
    } else if (char === "*") {
      pattern += "[^/]*";
    } else if (char === "?") {
      pattern += "[^/]";
    } else if (char === "{") {
      braces++;
      pattern += "(?:";
    } else if (char === "}" && braces > 0) {
      braces--;
      pattern += ")";
    } else if (char === "," && braces > 0) {
      pattern += "|";
    } else {
      pattern += char.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&");
    }
  }
  if (braces > 0) {
    throw new Error(`Unclosed "{" in glob ${glob}`);
  }
  return new RegExp(`^${pattern}$`);
}

/**
 * Splits a command template into argv, honouring single and double quotes, then puts
 * `file` in place of `{file}`. The file is substituted after splitting, so it always
 * stays inside one argument whatever it contains.
 */
export function commandArgv(template: string, file?: string): string[] {
  const tokens: string[] = [];
  let current = "";
  let inToken = false;
  let quote: string | null = null;
  for (const char of template) {
    if (quote !== null) {
      if (char === quote) {
        quote = null;
      } else {
        current += char;
      }
    } else if (char === '"' || char === "'") {
      quote = char;
      inToken = true;
    } else if (/\s/.test(char)) {
      if (inToken) {
        tokens.push(current);
        current = "";
        inToken = false;
      }
    } else {
      current += char;
      inToken = true;
    }
  }
  if (quote !== null) {
    throw new Error(`Unclosed ${quote} in command ${template}`);
  }
  if (inToken) {
    tokens.push(current);
  }
  if (tokens.length === 0) {
    throw new Error("The command is empty");
  }
  const hasFile = tokens.some((token) => token.includes("{file}"));
  if (file === undefined && hasFile) {
    throw new Error(`The command ${template} has {file} but no file was given`);
  }
  if (file !== undefined && !hasFile) {
    throw new Error(`The command ${template} must contain {file}`);
  }
  return file === undefined ? tokens : tokens.map((token) => token.replaceAll("{file}", file));
}

/** Terminal colour and cursor sequences, which test runners print when they think it is a terminal. */
// biome-ignore lint/suspicious/noControlCharactersInRegex: matching the escape character is the point.
const ANSI_ESCAPE = /\u001b\[[0-?]*[ -/]*[@-~]/g;

/** The last `count` lines of `text`, without terminal escapes or a trailing empty line. */
export function lastLines(text: string, count = OUTPUT_LINES): string {
  const lines = text.replace(ANSI_ESCAPE, "").replace(/\r\n?/g, "\n").split("\n");
  if (lines.at(-1) === "") {
    lines.pop();
  }
  return lines.slice(-count).join("\n");
}

function isInside(root: string, target: string): boolean {
  const relative = path.relative(root, target);
  return (
    relative === "" ||
    (relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative))
  );
}

/** The real path of `target`, or of its nearest existing ancestor when it does not exist yet. */
function realAncestor(target: string): string {
  let current = target;
  for (;;) {
    try {
      return realpathSync(current);
    } catch {
      const parent = path.dirname(current);
      if (parent === current) {
        return current;
      }
      current = parent;
    }
  }
}

function exists(target: string): boolean {
  try {
    lstatSync(target);
    return true;
  } catch {
    return false;
  }
}

/** Checks a project-relative path the referee will write; returns it normalized, or why it is refused. */
function checkRelative(projectDir: string, file: string): { path: string } | { problem: string } {
  if (file === "" || file.includes("\0")) {
    return { problem: "is empty or has a NUL character" };
  }
  if (file.includes("\\")) {
    return { problem: "must use / as the separator" };
  }
  if (path.posix.isAbsolute(file) || path.win32.isAbsolute(file)) {
    return { problem: "must be relative to the project" };
  }
  const normalized = path.posix.normalize(file);
  if (normalized === "." || normalized === ".." || normalized.startsWith("../")) {
    return { problem: "leaves the project" };
  }
  const segments = normalized.split("/");
  // node_modules in the scratch copy is a link to the real one, so writing there would escape it.
  if (segments.includes("node_modules") || NOT_COPIED.has(segments[0] ?? "")) {
    return { problem: `is inside ${segments.includes("node_modules") ? "node_modules" : segments[0]}/` };
  }
  if (!isInside(realpathSync(projectDir), realAncestor(path.join(projectDir, normalized)))) {
    return { problem: "leaves the project through a symbolic link" };
  }
  return { path: normalized };
}

function guardTestPath(
  projectDir: string,
  file: string,
  globs: readonly string[],
): { path: string } | { problem: string } {
  const checked = checkRelative(projectDir, file);
  if ("problem" in checked) {
    return checked;
  }
  if (!globs.some((glob) => globToRegExp(glob).test(checked.path))) {
    return { problem: `does not match the test globs ${globs.join(", ")}` };
  }
  if (exists(path.join(projectDir, checked.path))) {
    return { problem: "would overwrite an existing file" };
  }
  return checked;
}

/**
 * The real path of the folder to copy, and where the project is inside it (with `/`, empty when
 * they are the same). Throws unless `workspaceRoot` leads to the project or a folder above it.
 */
export function resolveWorkspace(projectDir: string, workspaceRoot = "."): { root: string; within: string } {
  const root = path.resolve(projectDir, workspaceRoot);
  // Real paths, so a symbolic link on the way down cannot lead the work out of the copy.
  const realRoot = exists(root) ? realpathSync(root) : undefined;
  const project = realpathSync(projectDir);
  if (realRoot === undefined || !isInside(realRoot, project)) {
    throw new Error(
      `workspaceRoot ${JSON.stringify(workspaceRoot)} must lead to the project folder or a folder above it`,
    );
  }
  return { root: realRoot, within: path.relative(realRoot, project).split(path.sep).join("/") };
}

export interface CopyOptions {
  workspaceRoot?: string;
  exclude?: readonly string[];
  /** More names to leave out at the top of the project and of the workspace. */
  alsoSkip?: readonly string[];
}

export interface WorkspaceCopy {
  /** The project's folder inside the copy. */
  cwd: string;
  /** The project's path from the top of the copy, with `/`; empty when they are the same. */
  within: string;
  /** Whether the entry at this path (from the top of the copy, with `/`) is left out by its name. */
  skips: (relative: string) => boolean;
}

/**
 * Copies the project's workspace into the empty folder `scratch`, linking every node_modules
 * directory instead of copying it.
 */
export function copyWorkspace(projectDir: string, scratch: string, options: CopyOptions = {}): WorkspaceCopy {
  const { root, within } = resolveWorkspace(projectDir, options.workspaceRoot);
  const names = new Set([...NOT_COPIED, ...(options.alsoSkip ?? [])]);
  const skips = (relative: string): boolean => {
    // The way down to the project is always copied, whatever its folders are called.
    if (within === relative || within.startsWith(`${relative}/`)) {
      return false;
    }
    const parent = path.posix.dirname(relative);
    const top = parent === "." || parent === within;
    const name = path.posix.basename(relative);
    return NOT_COPIED_ANYWHERE.has(name) || (top && names.has(name));
  };
  const excluded = new Set(
    [scratch, ...(options.exclude ?? [])].filter(exists).map((folder) => realpathSync(folder)),
  );

  const copy = (dir: string): void => {
    for (const entry of readdirSync(path.join(root, dir), { withFileTypes: true })) {
      const relative = dir === "" ? entry.name : `${dir}/${entry.name}`;
      const source = path.join(root, relative);
      const target = path.join(scratch, relative);
      if (skips(relative) || excluded.has(source)) {
        continue;
      }
      if (entry.name === "node_modules") {
        symlinkSync(source, target, "junction");
      } else if (entry.isSymbolicLink()) {
        symlinkSync(readlinkSync(source), target);
      } else if (entry.isDirectory()) {
        mkdirSync(target);
        copy(relative);
      } else if (entry.isFile()) {
        copyFileSync(source, target);
      }
    }
  };
  copy("");
  return { cwd: path.join(scratch, within), within, skips };
}

/** Writes `content` at `file` inside `root`, refusing to follow links out of it. */
function writeInside(root: string, file: string, content: string): void {
  const target = path.join(root, file);
  mkdirSync(path.dirname(target), { recursive: true });
  if (!isInside(realpathSync(root), realpathSync(path.dirname(target)))) {
    throw new Error(`${file} leaves the scratch copy through a symbolic link`);
  }
  writeFileSync(target, content);
}

interface RunResult {
  exitCode: number | null;
  signal: NodeJS.Signals | null;
  timedOut: boolean;
  durationMs: number;
  output: string;
}

function passed(run: RunResult): boolean {
  return !run.timedOut && run.exitCode === 0;
}

function describeRun(run: RunResult, timeoutMs: number): string {
  if (run.timedOut) {
    return `timed out after ${timeoutMs} ms`;
  }
  return run.signal === null ? `exit code ${run.exitCode}` : `killed by ${run.signal}`;
}

/** Runs argv in its own process group; on timeout the whole group is killed. */
function runCommand(
  argv: string[],
  cwd: string,
  timeoutMs: number,
  env: NodeJS.ProcessEnv,
): Promise<RunResult> {
  const [command = "", ...args] = argv;
  const started = performance.now();
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd,
      env,
      detached: process.platform !== "win32",
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });
    let output = "";
    let timedOut = false;
    let settled = false;
    let exit: { code: number | null; signal: NodeJS.Signals | null } | undefined;
    let drain: NodeJS.Timeout | undefined;

    const collect = (chunk: Buffer) => {
      output += chunk.toString("utf8");
      if (output.length > MAX_OUTPUT_CHARS) {
        output = output.slice(-MAX_OUTPUT_CHARS);
      }
    };
    child.stdout.on("data", collect);
    child.stderr.on("data", collect);

    const killGroup = () => {
      if (child.pid === undefined) {
        return;
      }
      try {
        if (process.platform === "win32") {
          child.kill("SIGKILL");
        } else {
          process.kill(-child.pid, "SIGKILL");
        }
      } catch {
        // The group is already gone.
      }
    };
    const timer = setTimeout(() => {
      timedOut = true;
      killGroup();
    }, timeoutMs);
    const finish = () => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      clearTimeout(drain);
      // Leftover children (watchers, workers) of a finished run go too.
      killGroup();
      resolve({
        exitCode: exit?.code ?? null,
        signal: exit?.signal ?? null,
        timedOut,
        durationMs: Math.round(performance.now() - started),
        output,
      });
    };

    child.on("error", (error) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      clearTimeout(drain);
      killGroup();
      reject(new Error(`Could not run ${command}: ${error.message}`));
    });
    child.on("exit", (code, signal) => {
      exit = { code, signal };
      drain = setTimeout(finish, DRAIN_MS);
    });
    child.on("close", finish);
  });
}

function since(started: number): number {
  return Math.round(performance.now() - started);
}

/**
 * Judges whether `test` is kept as a test that kills `survivor` in the project at
 * `projectDir`. Everything runs in a fresh scratch copy, which is always deleted.
 * Throws only for problems with the inputs (a bad command template, a survivor that
 * does not match the source, a command that cannot be started).
 */
export async function judgeTest(
  projectDir: string,
  survivor: Survivor,
  test: ProposedTest,
  options: RefereeOptions = {},
): Promise<RefereeResult> {
  const runs = options.runs ?? 3;
  const timeoutMs = options.timeoutMs ?? 60_000;
  const globs = options.testGlobs ?? DEFAULT_TEST_GLOBS;
  const env = options.env ?? process.env;
  if (!Number.isInteger(runs) || runs < 1) {
    throw new RangeError(`runs must be a positive integer, got ${runs}`);
  }
  if (!(timeoutMs > 0)) {
    throw new RangeError(`timeoutMs must be positive, got ${timeoutMs}`);
  }
  const suiteArgv = commandArgv(options.suiteCommand ?? DEFAULT_SUITE_COMMAND);
  const fileCommand = options.fileCommand ?? DEFAULT_FILE_COMMAND;
  commandArgv(fileCommand, "x");

  const project = path.resolve(projectDir);
  const durationsMs: Partial<Record<RefereeStep, number>> = {};
  const refuse = (code: RefusalCode, reason: string, output = ""): RefereeResult => ({
    verdict: "refused",
    code,
    reason,
    durationsMs,
    output: lastLines(output),
  });

  // 1. Path guard.
  let started = performance.now();
  const guard = guardTestPath(project, test.path, globs);
  durationsMs.path_guard = since(started);
  if ("problem" in guard) {
    return refuse("outside_test_files", `The test path ${JSON.stringify(test.path)} ${guard.problem}.`);
  }
  const source = checkRelative(project, survivor.file);
  if ("problem" in source) {
    throw new Error(`The survivor's file ${survivor.file} ${source.problem}`);
  }
  const fileArgv = commandArgv(fileCommand, guard.path);

  const scratchRoot = path.resolve(options.scratchRoot ?? tmpdir());
  mkdirSync(scratchRoot, { recursive: true });
  const scratch = mkdtempSync(path.join(scratchRoot, "stakeout-referee-"));
  try {
    started = performance.now();
    const { cwd } = copyWorkspace(project, scratch, options);
    writeInside(cwd, guard.path, test.content);
    durationsMs.copy = since(started);

    // 2. Real code, N runs (stopping early once it has both passed and failed).
    started = performance.now();
    const realRuns: RunResult[] = [];
    for (let i = 0; i < runs; i++) {
      realRuns.push(await runCommand(fileArgv, cwd, timeoutMs, env));
      if (realRuns.some(passed) && !realRuns.every(passed)) {
        break;
      }
    }
    durationsMs.real_code = since(started);
    const failures = realRuns.filter((run) => !passed(run));
    const lastFailure = failures.at(-1);
    if (lastFailure !== undefined) {
      const detail = describeRun(lastFailure, timeoutMs);
      if (failures.length === realRuns.length) {
        return refuse(
          "fails_on_real_code",
          `The test fails on the real code in all ${realRuns.length} runs (last: ${detail}).`,
          lastFailure.output,
        );
      }
      return refuse(
        "flaky_on_real_code",
        `The test passed ${realRuns.length - failures.length} of ${realRuns.length} runs on the real code (a failing run: ${detail}).`,
        lastFailure.output,
      );
    }

    // 3. Mutant.
    const sourcePath = path.join(cwd, source.path);
    if (!lstatSync(sourcePath).isFile()) {
      throw new Error(`The survivor's file ${survivor.file} is not a regular file`);
    }
    const original = readFileSync(sourcePath, "utf8");
    if (sliceLocation(original, survivor.location) !== survivor.original) {
      throw new Error(`${survivor.file} does not match the report for mutant ${survivor.id}`);
    }
    writeFileSync(sourcePath, applyMutant(original, survivor.location, survivor.replacement));
    started = performance.now();
    const mutantRun = await runCommand(fileArgv, cwd, timeoutMs, env);
    durationsMs.mutant = since(started);
    if (mutantRun.timedOut) {
      return refuse(
        "timed_out",
        `The test did not finish within ${timeoutMs} ms with mutant ${survivor.id} applied.`,
        mutantRun.output,
      );
    }
    if (mutantRun.exitCode === 0) {
      return refuse(
        "does_not_catch_mutant",
        `The test still passes with mutant ${survivor.id} (${survivor.mutator}) applied.`,
        mutantRun.output,
      );
    }

    // 4. Whole suite, on the real code again.
    writeFileSync(sourcePath, original);
    started = performance.now();
    const suiteRun = await runCommand(suiteArgv, cwd, timeoutMs, env);
    durationsMs.suite = since(started);
    if (!passed(suiteRun)) {
      return refuse(
        "breaks_suite",
        `The whole suite fails with the test in place (${describeRun(suiteRun, timeoutMs)}).`,
        suiteRun.output,
      );
    }

    // 5. Kept.
    return {
      verdict: "kept",
      reason: `The test passes ${runs} times on the real code, catches mutant ${survivor.id} (${describeRun(mutantRun, timeoutMs)}) and the suite passes.`,
      durationsMs,
      output: lastLines(suiteRun.output),
    };
  } finally {
    // rm removes the node_modules links themselves, never what they point to.
    rmSync(scratch, { recursive: true, force: true, maxRetries: 3 });
  }
}

import { spawnSync } from "node:child_process";
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { isDeepStrictEqual } from "node:util";
import {
  commandArgv,
  LEDGER_FILE,
  lastLines,
  type MutantJudged,
  openLedger,
  readReport,
  survivors,
} from "@stakeout/core";
import { loadConfig } from "./config.js";
import { fileName } from "./pipeline.js";
import {
  collectReport,
  GATE_FILE,
  type GateMutant,
  type GateRecord,
  type GateSonar,
  type NightReport,
  type SonarCondition,
} from "./report.js";

/** The Gatekeeper: puts a night's kept tests on a branch and opens a pull request. It never merges. */

export interface CommandResult {
  status: number | null;
  stdout: string;
  stderr: string;
  /** Set when the command could not be run at all. */
  error?: NodeJS.ErrnoException;
}

/** Runs one argv in a folder, without a shell. */
export type CommandRunner = (argv: string[], cwd: string) => CommandResult;

export const runArgv: CommandRunner = (argv, cwd) => {
  const [command = "", ...args] = argv;
  const run = spawnSync(command, args, { cwd, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  return { status: run.status, stdout: run.stdout ?? "", stderr: run.stderr ?? "", error: run.error };
};

export interface GateOptions {
  night: string;
  target: string;
  /**
   * The folder the night ran in, when that was on another machine. Must be the ledger's target exactly,
   * and `target` must hold the same mutated files.
   */
  movedFrom?: string;
  /** Stop after the commit: no push, no pull request. */
  dryRun?: boolean;
  /** Where `<night>/` folders are. Defaults to `./runs`. */
  runsDir?: string;
  /** Runs git, the tests and `gh`. */
  run?: CommandRunner;
  fetch?: typeof fetch;
  /** Waits between SonarQube polls; with `now`, the clock of the 15 minute limit. */
  sleep?: (ms: number) => Promise<unknown>;
  now?: () => number;
  /** Read for `SONAR_PROJECT_KEY`, `SONAR_TOKEN` and `STAKEOUT_REPORT_URL`. */
  env?: NodeJS.ProcessEnv;
  log?: (line: string) => void;
}

/** What `gate.json` holds. */
export type GateResult = GateRecord & {
  /** The folder the night ran in, when it was gated somewhere else with `movedFrom`. */
  movedFrom?: string;
  /** The config's `checkCommands` as they ran on the commit; absent when there were none to run. */
  checks?: GateCheck[];
  /** Set when a check failed, so nothing was pushed. */
  status?: "checks_failed";
};

export interface GateCheck {
  command: string;
  ok: boolean;
  /** Null when the command could not be run or was killed. */
  exitCode: number | null;
}

const CHECK_OUTPUT_LINES = 20;
const SONAR_POLL_MS = 30_000;
const SONAR_LIMIT_MS = 15 * 60_000;

const LOCKFILES = new Set([
  "package-lock.json",
  "npm-shrinkwrap.json",
  "pnpm-lock.yaml",
  "yarn.lock",
  "bun.lock",
  "bun.lockb",
]);

interface KeptTest {
  testFile: string;
  content: string;
  mutant: GateMutant;
}

/** The tests the Referee kept, from the ledger and the night's `kept/` folder. */
function keptTests(nightDir: string, warn: (message: string) => void): KeptTest[] {
  if (!existsSync(path.join(nightDir, LEDGER_FILE))) {
    return [];
  }
  const judged = new Map<string, MutantJudged>();
  for (const event of openLedger(nightDir, { warn }).state.events) {
    if (event.type === "mutant_judged") {
      judged.set(event.mutantId, event);
    }
  }
  const kept = [...judged.values()].filter((event) => event.verdict === "kept");
  if (kept.length === 0) {
    return [];
  }
  const report = readReport(JSON.parse(readFileSync(path.join(nightDir, "mutation.json"), "utf8")));
  const all = survivors(report);
  return kept.flatMap(({ mutantId, testFile }) => {
    const survivor = all.find((candidate) => candidate.id === mutantId);
    const file =
      testFile === undefined ? undefined : path.join(nightDir, "kept", fileName(mutantId), testFile);
    if (testFile === undefined || file === undefined || survivor === undefined || !existsSync(file)) {
      warn(`mutant ${mutantId} is kept in the ledger, but its test or its mutant is missing`);
      return [];
    }
    const mutant = {
      id: mutantId,
      file: survivor.file,
      line: survivor.location.start.line,
      mutator: survivor.mutator,
    };
    return [{ testFile, content: readFileSync(file, "utf8"), mutant }];
  });
}

const isWithin = (root: string, file: string) => {
  const relative = path.relative(root, file);
  return relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
};

/** Throws when writing `file` (relative to `target`) would land outside the target. */
function checkInside(target: string, file: string): void {
  let ancestor = path.resolve(target, file);
  const lexicallyInside = isWithin(target, ancestor);
  while (!existsSync(ancestor)) {
    ancestor = path.dirname(ancestor);
  }
  if (!lexicallyInside || !isWithin(target, realpathSync(ancestor))) {
    throw new Error(`The kept test path ${JSON.stringify(file)} leaves the target`);
  }
}

/** `dir/name.test.ext` becomes `dir/name.stakeout-<mutantId>.test.ext`. */
function renamed(testFile: string, mutantId: string): string {
  const { dir, name, ext } = path.posix.parse(testFile);
  const stem = name.endsWith(".test") ? name.slice(0, -".test".length) : name;
  return path.posix.join(dir, `${stem}.stakeout-${fileName(mutantId)}.test${ext}`);
}

/** What is at `file`: its text, `null` for something that is not a plain file, undefined for nothing. */
function contentAt(file: string): string | null | undefined {
  const stat = lstatSync(file, { throwIfNoEntry: false });
  if (stat === undefined) {
    return undefined;
  }
  return stat.isFile() ? readFileSync(file, "utf8") : null;
}

/** A package.json without what adding Stryker puts in it. */
function withoutStryker(text: string): unknown {
  const json = JSON.parse(text) as Record<string, unknown>;
  for (const key of ["dependencies", "devDependencies", "scripts"]) {
    const entries = Object.entries((json[key] ?? {}) as Record<string, string>).filter(([name, value]) =>
      key === "scripts" ? !/\bstryker\b/.test(value) : !name.startsWith("@stryker-mutator/"),
    );
    if (entries.length === 0) {
      delete json[key];
    } else {
      json[key] = Object.fromEntries(entries);
    }
  }
  return json;
}

/** The changed paths of a repo that Stakeout did not make itself. */
function foreignChanges(
  root: string,
  within: string,
  runsWithin: string | undefined,
  git: (...args: string[]) => string,
): string[] {
  const entries = git("status", "--porcelain=v1", "-z", "--untracked-files=all").split("\0");
  const changed: string[] = [];
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i] ?? "";
    if (entry === "") {
      continue;
    }
    changed.push(entry.slice(3));
    // A rename or copy is followed by the path it came from.
    if (/[RC]/.test(entry.slice(0, 2))) {
      changed.push(entries[++i] ?? "");
    }
  }
  const prefix = within === "" ? "" : `${within}/`;
  const addedStryker = (file: string) => {
    try {
      const before = git("show", `HEAD:${file}`);
      const after = readFileSync(path.join(root, file), "utf8");
      return isDeepStrictEqual(withoutStryker(before), withoutStryker(after));
    } catch {
      return false;
    }
  };
  const manifests = changed.filter((file) => path.posix.basename(file) === "package.json");
  const strykerManifests = new Set(manifests.filter(addedStryker));
  return changed.filter((file) => {
    const local = file.startsWith(prefix) ? file.slice(prefix.length) : undefined;
    const ours =
      local === "stryker.config.json" ||
      local === "stakeout.config.json" ||
      local?.startsWith("reports/") ||
      local?.startsWith(".stryker-tmp/") ||
      (runsWithin !== undefined && file.startsWith(`${runsWithin}/`)) ||
      strykerManifests.has(file) ||
      // A lockfile is only ours when Stryker was added to a package.json.
      (LOCKFILES.has(path.posix.basename(file)) && strykerManifests.size > 0);
    return !ours;
  });
}

/**
 * Throws unless every file the night mutated is in `target` with the content it had then, CRLF and LF
 * being the same. Returns how many files that is.
 */
function checkSameCode(nightDir: string, target: string): number {
  const report = readReport(JSON.parse(readFileSync(path.join(nightDir, "mutation.json"), "utf8")));
  const lf = (text: string) => text.replaceAll("\r\n", "\n");
  const files = Object.entries(report.files);
  const wrong = files.flatMap(([file, { source }]) => {
    try {
      return lf(readFileSync(path.join(target, file), "utf8")) === lf(source) ? [] : [`${file} (differs)`];
    } catch (error) {
      const { code } = error as NodeJS.ErrnoException;
      if (code === "ENOENT" || code === "ENOTDIR" || code === "EISDIR") {
        return [`${file} (missing)`];
      }
      throw error;
    }
  });
  if (wrong.length > 0) {
    const more = wrong.length > 10 ? [`and ${wrong.length - 10} more`] : [];
    throw new Error(
      [`${target} does not hold the code the night mutated:`, ...wrong.slice(0, 10), ...more].join("\n  "),
    );
  }
  return files.length;
}

function writeGate(nightDir: string, record: GateRecord): void {
  const file = path.join(nightDir, GATE_FILE);
  writeFileSync(`${file}.tmp`, `${JSON.stringify(record, null, 2)}\n`);
  renameSync(`${file}.tmp`, file);
}

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;
const where = (mutant: GateMutant) => `${mutant.file}:${mutant.line} ${mutant.mutator}`;
const cell = (text: string) => text.replace(/\s+/g, " ").replace(/\|/g, "\\|").replace(/</g, "&lt;");

function prBody(report: NightReport, record: GateResult, reportUrl: string | undefined): string {
  const caught = record.added.reduce((sum, test) => sum + test.mutants.length, 0);
  // Projected from the tests committed here, which can be fewer than the night kept.
  const after = report.total === 0 ? 0 : Math.round(((report.killed + caught) / report.total) * 1000) / 10;
  return [
    `Mutation score: ${report.scoreBefore}% → ${after}% (projected)`,
    "",
    "| Test | Mutant it catches |",
    "| --- | --- |",
    ...record.added.flatMap((test) =>
      test.mutants.map((mutant) => `| ${cell(test.path)} | ${cell(where(mutant))} |`),
    ),
    "",
    `Refused: ${report.atLarge.length}. Harmless: ${report.harmless.length}.`,
    ...(record.dropped.length === 0 ? [] : [`Kept tests left out: ${record.dropped.length}.`]),
    ...(record.checks
      ? ["", ...record.checks.map(({ command }) => `Checks run before opening: ${command} ✓`)]
      : []),
    ...(reportUrl ? ["", `Report: ${reportUrl}`] : []),
    "",
    "Opened by Stakeout's Gatekeeper. It never merges: a person decides.",
    "",
  ].join("\n");
}

/** A command as a person can paste it into a POSIX shell. */
const shellLine = (argv: string[]) =>
  argv.map((arg) => (/^[\w./:=-]+$/.test(arg) ? arg : `'${arg.replaceAll("'", "'\\''")}'`)).join(" ");

/** Runs every check, so one night's log shows all that is wrong, and logs those that fail. */
function runChecks(
  commands: { command: string; argv: string[] }[],
  cwd: string,
  run: CommandRunner,
  log: (line: string) => void,
): GateCheck[] {
  return commands.map(({ command, argv }) => {
    const result = run(argv, cwd);
    const ok = !result.error && result.status === 0;
    const exitCode = result.error ? null : result.status;
    if (!ok) {
      const output = [result.stdout, result.stderr, result.error?.message ?? ""]
        .filter((text) => text !== "")
        .map((text) => text.replace(/\r?\n$/, ""))
        .join("\n");
      log(`checks failed: ${command} (exit ${exitCode})\n${lastLines(output, CHECK_OUTPUT_LINES)}`);
    }
    return { command, ok, exitCode };
  });
}

/** Polls SonarQube until the gate of the pull request is OK or ERROR, for up to 15 minutes. */
async function sonarStatus(key: string, pr: string, options: GateOptions): Promise<GateSonar> {
  const { env = process.env, sleep = delay, now = Date.now } = options;
  const request = options.fetch ?? fetch;
  const url = `https://sonarcloud.io/api/qualitygates/project_status?projectKey=${encodeURIComponent(key)}&pullRequest=${pr}`;
  const headers: Record<string, string> = env.SONAR_TOKEN
    ? { authorization: `Bearer ${env.SONAR_TOKEN}` }
    : {};
  const deadline = now() + SONAR_LIMIT_MS;
  let last = "no answer";
  for (;;) {
    try {
      const response = await request(url, { headers, signal: AbortSignal.timeout(10_000) });
      if (response.ok) {
        const { projectStatus } = (await response.json()) as {
          projectStatus?: { status?: string; conditions?: (SonarCondition & { status: string })[] };
        };
        const status = projectStatus?.status;
        if (status === "OK") {
          return { status };
        }
        if (status === "ERROR") {
          const failed = (projectStatus?.conditions ?? []).filter((item) => item.status === "ERROR");
          return { status, conditions: failed };
        }
        last = `status ${status ?? "missing"}`;
      } else {
        await response.body?.cancel();
        last = `HTTP ${response.status}`;
      }
    } catch {
      last = "no answer";
    }
    if (now() + SONAR_POLL_MS > deadline) {
      return { status: "NONE", detail: `no result after 15 minutes (last: ${last})` };
    }
    await sleep(SONAR_POLL_MS);
  }
}

function sonarComment(sonar: GateSonar): string {
  if (sonar.status === "OK") {
    return "SonarQube quality gate passed: ready for a person to review.";
  }
  if (sonar.status === "ERROR") {
    const conditions = (sonar.conditions ?? []).map(
      (item) =>
        `- ${item.metricKey}: ${item.actualValue} (fails when ${item.comparator === "LT" ? "less" : "greater"} than ${item.errorThreshold})`,
    );
    return ["SonarQube quality gate failed:", "", ...conditions, "", "Not ready: the gate failed."].join(
      "\n",
    );
  }
  return `SonarQube quality gate: ${sonar.detail}. This pull request has not been checked by it.`;
}

/**
 * Commits a night's kept tests on `stakeout/<night>`, pushes it and opens a pull request.
 * Returns the record written to `gate.json`, or undefined when the night kept no test.
 * Throws, after writing `gate.json` and before pushing, when one of the config's checks fails.
 */
export async function runGate(options: GateOptions): Promise<GateResult | undefined> {
  const { night, movedFrom, dryRun = false, run = runArgv, env = process.env, log = () => {} } = options;
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(night)) {
    throw new Error(`The night id ${JSON.stringify(night)} must be letters, digits, ".", "_" or "-"`);
  }
  const runsDir = path.resolve(options.runsDir ?? "runs");
  const nightDir = path.join(runsDir, night);
  const kept = keptTests(nightDir, (message) => log(`warning: ${message}`));
  if (kept.length === 0) {
    log(`night ${night} kept no tests: nothing to do`);
    return undefined;
  }

  const resolved = path.resolve(options.target);
  const started = openLedger(nightDir, { warn: () => {} }).state.events.find(
    (event) => event.type === "night_started",
  );
  if (movedFrom !== undefined) {
    if (movedFrom !== started?.target) {
      const ranIn = started?.target ?? "an unrecorded folder";
      throw new Error(`--moved-from ${movedFrom} does not match: night ${night} ran in ${ranIn}`);
    }
    const matched = checkSameCode(nightDir, resolved);
    log(`night ran in ${movedFrom}; gating in ${resolved}: ${matched} mutated files match`);
  } else if (started && started.target !== resolved) {
    throw new Error(`Night ${night} belongs to ${started.target}, not ${resolved}`);
  }
  const target = realpathSync(resolved);
  const { config } = loadConfig(target);
  // Split before anything is written, so a command that cannot be split changes nothing.
  const checks = (config.checkCommands ?? []).map((command) => ({ command, argv: commandArgv(command) }));

  const gitIn = (cwd: string, ...args: string[]) => {
    const result = run(["git", "--literal-pathspecs", ...args], cwd);
    if (result.error || result.status !== 0) {
      throw new Error(`git ${args[0]} failed: ${result.error?.message ?? result.stderr.trim()}`);
    }
    return result.stdout;
  };
  const root = gitIn(target, "rev-parse", "--show-toplevel").replace(/\r?\n$/, "");
  const git = (...args: string[]) => gitIn(root, ...args);
  const relativeToRoot = (folder: string) => path.relative(root, folder).split(path.sep).join("/");
  const within = relativeToRoot(target);
  const runsRelative = relativeToRoot(realpathSync(runsDir));
  const runsWithin = runsRelative === "" || runsRelative.startsWith("..") ? undefined : runsRelative;
  const foreign = foreignChanges(root, within, runsWithin, git);
  if (foreign.length > 0) {
    throw new Error(`The worktree of ${root} has changes Stakeout did not make: ${foreign.join(", ")}`);
  }

  const branch = `stakeout/${night}`;
  const head = git("rev-parse", "HEAD").trim();
  const current = run(["git", "symbolic-ref", "--quiet", "--short", "HEAD"], root);
  const switchBack = current.status === 0 ? [current.stdout.trim()] : ["--detach", head];
  if (run(["git", "rev-parse", "--verify", "--quiet", `refs/heads/${branch}`], root).status === 0) {
    throw new Error(`Branch ${branch} already exists; delete it (git branch -D ${branch}) to run again`);
  }
  git("switch", "--create", branch);

  const record: GateResult = { night, branch, added: [], dropped: [], dryRun, movedFrom };
  /** Paths from the target of the files written here and not dropped. */
  const written = new Set<string>();
  const repoPath = (file: string) => (within === "" ? file : `${within}/${file}`);
  let suiteFailed = false;
  try {
    for (const { testFile, content, mutant } of kept) {
      let file = path.posix.normalize(testFile);
      checkInside(target, file);
      let present = contentAt(path.join(target, file));
      if (present !== undefined && present !== content) {
        file = renamed(file, mutant.id);
        checkInside(target, file);
        present = contentAt(path.join(target, file));
      }
      if (present === undefined) {
        mkdirSync(path.dirname(path.join(target, file)), { recursive: true });
        writeFileSync(path.join(target, file), content, { flag: "wx" });
        written.add(file);
        record.added.push({ path: file, mutants: [mutant] });
      } else if (present === content && written.has(file)) {
        record.added.find((test) => test.path === file)?.mutants.push(mutant);
      } else {
        const reason = present === content ? "already in the target" : "its path and renamed path are taken";
        record.dropped.push({ mutantId: mutant.id, path: file, reason });
      }
    }

    const passes = (argv: string[]) => {
      const result = run(argv, target);
      if (result.error) {
        throw new Error(`Could not run ${argv[0]}: ${result.error.message}`);
      }
      return result.status === 0;
    };
    const suite = commandArgv(config.tests.suiteCommand);
    if (written.size > 0 && !passes(suite)) {
      log("the suite fails with the kept tests: running each new test alone");
      const failing = [...written].filter((file) => !passes(commandArgv(config.tests.fileCommand, file)));
      for (const file of failing) {
        rmSync(path.join(target, file));
        written.delete(file);
        for (const test of record.added.filter((entry) => entry.path === file)) {
          for (const mutant of test.mutants) {
            record.dropped.push({ mutantId: mutant.id, path: file, reason: "fails when run alone" });
          }
        }
        log(`dropped ${file}: it fails when run alone`);
      }
      record.added = record.added.filter((test) => written.has(test.path));
      suiteFailed = written.size > 0 && !passes(suite);
    }

    if (written.size > 0 && !suiteFailed) {
      const paths = [...written].map(repoPath);
      const subject = `Add ${count(written.size, "test")} from Stakeout night ${night}`;
      const body = record.added
        .flatMap((test) => test.mutants.map((mutant) => `- ${test.path} → ${where(mutant)}`))
        .join("\n");
      git("add", "--", ...paths);
      // Naming the paths leaves anything else that is staged, such as the Stryker setup, out.
      git("commit", "-m", subject, "-m", body, "--", ...paths);
      record.commit = git("rev-parse", "HEAD").trim();
      // Here, while the branch is still checked out.
      if (checks.length > 0) {
        record.checks = runChecks(checks, target, run, log);
      }
    }
  } finally {
    if (record.commit === undefined) {
      for (const file of written) {
        // Unstaging first, in case the commit failed after `git add`.
        run(["git", "--literal-pathspecs", "reset", "--quiet", "--", repoPath(file)], root);
        rmSync(path.join(target, file), { force: true });
      }
    }
    git("switch", ...switchBack);
    if (record.commit === undefined) {
      git("branch", "-D", branch);
    }
  }

  if (record.commit === undefined) {
    record.stopped = suiteFailed ? "the suite fails with the kept tests" : "no test to add";
    record.added = [];
    writeGate(nightDir, record);
    log(`${record.stopped}: nothing committed or pushed`);
    return record;
  }
  const failedChecks = record.checks?.filter((check) => !check.ok) ?? [];
  if (failedChecks.length > 0) {
    record.status = "checks_failed";
  }
  writeGate(nightDir, record);
  log(`committed ${count(written.size, "test")} on ${branch}`);
  if (failedChecks.length > 0) {
    // Thrown so that the command exits non-zero.
    throw new Error(
      `${count(failedChecks.length, "check")} failed: nothing pushed, no pull request. The commit is on ${branch}`,
    );
  }
  if (dryRun) {
    log("dry run: not pushed, no pull request");
    return record;
  }

  const remoteHead = run(["git", "ls-remote", "--symref", "origin", "HEAD"], root);
  const base = /^ref: refs\/heads\/(\S+)\s+HEAD$/m.exec(remoteHead.stdout)?.[1] ?? "main";
  git("push", "-u", "origin", branch);
  const bodyFile = path.join(nightDir, "pr-body.md");
  const report = collectReport(nightDir, (message) => log(`warning: ${message}`));
  writeFileSync(bodyFile, prBody(report, record, env.STAKEOUT_REPORT_URL));
  const title = `Add ${count(written.size, "test")} from Stakeout night ${night}`;
  const create = ["gh", "pr", "create", "--base", base, "--head", branch, "--title", title];
  create.push("--body-file", bodyFile);
  const created = run(create, root);
  if (created.error?.code === "ENOENT") {
    log(`gh is not installed. Open the pull request with:\ncd ${shellLine([root])} && ${shellLine(create)}`);
    return record;
  }
  if (created.error || created.status !== 0) {
    const why = created.error?.message ?? created.stderr.trim();
    throw new Error(`gh pr create failed: ${why}\nRun it in ${root}: ${shellLine(create)}`);
  }
  const link = /https:\/\/\S+\/pull\/(\d+)/.exec(created.stdout);
  record.prUrl = link?.[0];
  writeGate(nightDir, record);
  log(`pull request opened: ${record.prUrl ?? created.stdout.trim()}`);

  if (env.SONAR_PROJECT_KEY) {
    const [url, number] = link ?? [];
    if (url === undefined || number === undefined) {
      log("warning: gh printed no pull request address, so the SonarQube gate was not checked");
      return record;
    }
    record.sonar = await sonarStatus(env.SONAR_PROJECT_KEY, number, options);
    writeGate(nightDir, record);
    log(`SonarQube quality gate: ${record.sonar.status}`);
    const comment = run(["gh", "pr", "comment", url, "--body", sonarComment(record.sonar)], root);
    if (comment.error || comment.status !== 0) {
      log(`warning: gh pr comment failed: ${comment.error?.message ?? comment.stderr.trim()}`);
    }
  }
  return record;
}

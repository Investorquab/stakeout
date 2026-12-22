import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openLedger } from "@stakeout/core";
import { afterEach, describe, expect, it } from "vitest";
import { type CommandResult, type CommandRunner, type GateOptions, runArgv, runGate } from "../src/gate.js";
import { parseCli } from "../src/index.js";
import { writeReport } from "../src/report.js";

const sample = fileURLToPath(new URL("../../../fixtures/sample", import.meta.url));
const temps: string[] = [];
const PR = "https://github.com/o/r/pull/7";
const TIMEOUT = { timeout: 120_000 };

afterEach(() => {
  for (const dir of temps.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

const passing = (name: string) =>
  `import { expect, it } from "vitest";\nimport { shipping } from "../src/cart.js";\n\nit("${name}", () => {\n  expect(shipping(5000)).toBe(0);\n});\n`;
const failing = passing("fails").replace("toBe(0)", "toBe(1)");

function git(cwd: string, ...args: string[]): string {
  const result = spawnSync("git", args, { cwd, encoding: "utf8" });
  if (result.status !== 0) {
    throw new Error(result.stderr);
  }
  return result.stdout.trim();
}

/** A git repo of the sample project, and a night that kept these tests, one per mutant. */
function setup(tests: [file: string, content: string][], ranIn?: string) {
  const root = mkdtempSync(path.join(tmpdir(), "stakeout-gate-"));
  temps.push(root);
  const target = path.join(root, "sample");
  cpSync(sample, target, {
    recursive: true,
    filter: (source) => !["node_modules", ".stryker-tmp", "reports"].includes(path.basename(source)),
  });
  symlinkSync(path.join(sample, "node_modules"), path.join(target, "node_modules"), "junction");
  writeFileSync(path.join(target, ".gitignore"), "node_modules\n");
  git(target, "init", "--quiet", "--initial-branch=main");
  git(target, "config", "user.name", "Target Owner");
  git(target, "config", "user.email", "owner@example.com");
  git(target, "config", "commit.gpgsign", "false");
  git(target, "add", "-A");
  git(target, "commit", "--quiet", "-m", "start");

  const runsDir = path.join(root, "runs");
  const nightDir = path.join(runsDir, "n1");
  const ledger = openLedger(nightDir);
  const started = { type: "night_started", configHash: "h", survivorsTotal: tests.length } as const;
  ledger.record({ ...started, target: ranIn ?? target });
  const mutants = tests.map(([testFile, content], index) => {
    const id = String(index + 1);
    ledger.record({
      type: "mutant_judged",
      mutantId: id,
      verdict: "kept",
      testFile,
      attempts: 1,
      durationMs: 1,
    });
    mkdirSync(path.dirname(path.join(nightDir, "kept", id, testFile)), { recursive: true });
    writeFileSync(path.join(nightDir, "kept", id, testFile), content);
    const location = { start: { line: 1, column: 1 }, end: { line: 1, column: 2 } };
    return { id, mutatorName: "StringLiteral", replacement: '""', status: "Survived", location };
  });
  const source = readFileSync(path.join(target, "src/cart.js"), "utf8");
  const files = { "src/cart.js": { language: "javascript", source, mutants } };
  writeFileSync(path.join(nightDir, "mutation.json"), JSON.stringify({ schemaVersion: "1", files }));
  return { root, target, nightDir, options: { night: "n1", target, runsDir, env: {} } satisfies GateOptions };
}

/** Real commands, except `gh`, which only records its argv. */
function fakeGh(result: Partial<CommandResult> = {}) {
  const calls: string[][] = [];
  const run: CommandRunner = (argv, cwd) => {
    if (argv[0] !== "gh") {
      return runArgv(argv, cwd);
    }
    calls.push(argv);
    return { status: 0, stdout: `${PR}\n`, stderr: "", ...result };
  };
  return { run, calls };
}

function addOrigin(root: string, target: string): string {
  const origin = path.join(root, "origin.git");
  git(root, "init", "--quiet", "--bare", "--initial-branch=main", origin);
  git(target, "remote", "add", "origin", origin);
  git(target, "push", "--quiet", "origin", "main");
  return origin;
}

const committed = (target: string) => git(target, "diff", "--name-only", "main", "stakeout/n1").split("\n");

describe("the gatekeeper", () => {
  it("commits exactly the kept tests in one commit on a dry run", TIMEOUT, async () => {
    const { target, nightDir, options } = setup([
      ["test/a.test.js", passing("a")],
      ["test/b.test.js", passing("b")],
    ]);
    // Stakeout's own setup, one part of it even staged, stays out of the commit.
    const manifest = JSON.parse(readFileSync(path.join(target, "package.json"), "utf8"));
    manifest.devDependencies["@stryker-mutator/typescript-checker"] = "^9.0.0";
    writeFileSync(path.join(target, "package.json"), JSON.stringify(manifest));
    writeFileSync(path.join(target, "pnpm-lock.yaml"), "lockfileVersion: '9.0'\n");
    git(target, "add", "package.json");
    const gh = fakeGh();

    const record = await runGate({ ...options, dryRun: true, run: gh.run });

    expect(committed(target)).toEqual(["test/a.test.js", "test/b.test.js"]);
    expect(git(target, "rev-list", "--count", "main..stakeout/n1")).toBe("1");
    expect(git(target, "log", "-1", "--format=%an%n%B", "stakeout/n1")).toBe(
      "Target Owner\nAdd 2 tests from Stakeout night n1\n\n- test/a.test.js → src/cart.js:1 StringLiteral\n- test/b.test.js → src/cart.js:1 StringLiteral",
    );
    expect(git(target, "branch", "--show-current")).toBe("main");
    expect(gh.calls).toEqual([]);
    expect(JSON.parse(readFileSync(path.join(nightDir, "gate.json"), "utf8"))).toEqual(record);
    await writeReport(nightDir, { env: {} });
    for (const file of ["report.md", "report.html"]) {
      expect(readFileSync(path.join(nightDir, file), "utf8")).toContain("PR: not opened (dry run)");
    }
  });

  it("renames a test whose path is taken", TIMEOUT, async () => {
    const { target, options } = setup([["test/cart.test.js", passing("clash")]]);
    await runGate({ ...options, dryRun: true });
    expect(committed(target)).toEqual(["test/cart.stakeout-1.test.js"]);
  });

  it("drops a kept test that fails", TIMEOUT, async () => {
    const { target, options } = setup([
      ["test/a.test.js", passing("a")],
      ["test/bad.test.js", failing],
    ]);
    const record = await runGate({ ...options, dryRun: true });
    expect(committed(target)).toEqual(["test/a.test.js"]);
    expect(record?.dropped).toEqual([
      { mutantId: "2", path: "test/bad.test.js", reason: "fails when run alone" },
    ]);
    expect(existsSync(path.join(target, "test/bad.test.js"))).toBe(false);
  });

  it("leaves no branch and pushes nothing when the suite still fails", TIMEOUT, async () => {
    const { target, options } = setup([["test/a.test.js", passing("a")]]);
    writeFileSync(path.join(target, "test/broken.test.js"), failing);
    git(target, "add", "-A");
    git(target, "commit", "--quiet", "-m", "broken");
    const gh = fakeGh();
    const record = await runGate({ ...options, run: gh.run });
    expect(record?.stopped).toBe("the suite fails with the kept tests");
    expect(git(target, "branch", "--list", "stakeout/*")).toBe("");
    expect(git(target, "status", "--porcelain")).toBe("");
    expect(gh.calls).toEqual([]);
  });

  it("refuses a worktree with someone else's changes", async () => {
    const { target, options } = setup([["test/a.test.js", passing("a")]]);
    writeFileSync(path.join(target, "src/cart.js"), "// edited\n");
    await expect(runGate(options)).rejects.toThrow("src/cart.js");
    expect(git(target, "branch", "--list", "stakeout/*")).toBe("");
  });

  const SERVER = "/server/owo/packages/core";

  it("refuses a night that ran elsewhere unless told it moved", async () => {
    const { target, options } = setup([["test/a.test.js", passing("a")]], SERVER);
    await expect(runGate(options)).rejects.toThrow(`Night n1 belongs to ${SERVER}, not ${target}`);
    expect(git(target, "branch", "--list", "stakeout/*")).toBe("");
  });

  it("gates a moved night whose mutated files match, whatever their line ends", TIMEOUT, async () => {
    const { target, nightDir, options } = setup([["test/a.test.js", passing("a")]], SERVER);
    const file = path.join(target, "src/cart.js");
    writeFileSync(file, readFileSync(file, "utf8").replace(/\r?\n/g, "\r\n"));
    git(target, "commit", "--quiet", "--allow-empty", "-am", "crlf");
    const lines: string[] = [];

    const record = await runGate({
      ...options,
      movedFrom: SERVER,
      dryRun: true,
      log: (line) => lines.push(line),
    });

    expect(lines[0]).toBe(`night ran in ${SERVER}; gating in ${target}: 1 mutated files match`);
    expect(committed(target)).toEqual(["test/a.test.js"]);
    expect(record?.movedFrom).toBe(SERVER);
    expect(JSON.parse(readFileSync(path.join(nightDir, "gate.json"), "utf8"))).toEqual(record);
  });

  it("refuses a moved night when a mutated file has changed", async () => {
    const { target, nightDir, options } = setup([["test/a.test.js", passing("a")]], SERVER);
    writeFileSync(path.join(target, "src/cart.js"), "// changed\n");
    git(target, "commit", "--quiet", "-am", "changed");
    await expect(runGate({ ...options, movedFrom: SERVER, dryRun: true })).rejects.toThrow(
      "src/cart.js (differs)",
    );
    expect(git(target, "branch", "--list", "stakeout/*")).toBe("");
    expect(git(target, "status", "--porcelain")).toBe("");
    expect(existsSync(path.join(nightDir, "gate.json"))).toBe(false);
  });

  it("lists at most 10 of the mutated files a moved night lacks", async () => {
    const { nightDir, options } = setup([["test/a.test.js", passing("a")]], SERVER);
    const mutationFile = path.join(nightDir, "mutation.json");
    const report = JSON.parse(readFileSync(mutationFile, "utf8"));
    for (let i = 10; i < 22; i++) {
      report.files[`src/gone${i}.js`] = { language: "javascript", source: "", mutants: [] };
    }
    writeFileSync(mutationFile, JSON.stringify(report));
    const refusal = runGate({ ...options, movedFrom: SERVER, dryRun: true });
    await expect(refusal).rejects.toThrow(/src\/gone19\.js \(missing\)\n {2}and 2 more$/);
  });

  it("refuses a --moved-from that is not the ledger's target", async () => {
    const { target, options } = setup([["test/a.test.js", passing("a")]], SERVER);
    for (const movedFrom of [`${SERVER}/`, "/server/owo", target]) {
      await expect(runGate({ ...options, movedFrom, dryRun: true })).rejects.toThrow(
        `night n1 ran in ${SERVER}`,
      );
    }
    expect(git(target, "branch", "--list", "stakeout/*")).toBe("");
  });

  it("says so when the night kept nothing", async () => {
    const { options } = setup([]);
    const lines: string[] = [];
    await expect(runGate({ ...options, log: (line) => lines.push(line) })).resolves.toBeUndefined();
    expect(lines).toEqual(["night n1 kept no tests: nothing to do"]);
  });

  it("pushes, opens a pull request and comments the failed SonarQube gate", TIMEOUT, async () => {
    const { root, target, nightDir, options } = setup([["test/a.test.js", passing("a")]]);
    const origin = addOrigin(root, target);
    const gh = fakeGh();
    const condition = {
      status: "ERROR",
      metricKey: "new_coverage",
      comparator: "LT",
      errorThreshold: "80",
      actualValue: "10",
    };
    const answers = ["NONE", "ERROR"];
    const requests: [string, unknown][] = [];
    const fetch = (async (url: string, init: RequestInit) => {
      requests.push([url, init.headers]);
      return Response.json({ projectStatus: { status: answers.shift(), conditions: [condition] } });
    }) as typeof globalThis.fetch;

    const record = await runGate({
      ...options,
      run: gh.run,
      fetch,
      sleep: async () => {},
      env: { SONAR_PROJECT_KEY: "o_r", SONAR_TOKEN: "t", STAKEOUT_REPORT_URL: "https://example.com/r" },
    });

    expect(git(origin, "rev-parse", "stakeout/n1")).toBe(record?.commit);
    expect(gh.calls[0]?.slice(0, 7)).toEqual([
      "gh",
      "pr",
      "create",
      "--base",
      "main",
      "--head",
      "stakeout/n1",
    ]);
    const body = readFileSync(path.join(nightDir, "pr-body.md"), "utf8");
    expect(body).toContain("0% → 100% (projected)");
    expect(body).toContain("| test/a.test.js | src/cart.js:1 StringLiteral |");
    expect(body).toContain("Report: https://example.com/r");
    expect(body).toContain("It never merges: a person decides.");
    expect(requests).toHaveLength(2);
    expect(requests[0]).toEqual([
      "https://sonarcloud.io/api/qualitygates/project_status?projectKey=o_r&pullRequest=7",
      { authorization: "Bearer t" },
    ]);
    expect(gh.calls[1]?.at(-1)).toContain("new_coverage: 10 (fails when less than 80)");
    expect(gh.calls[1]?.at(-1)).toContain("Not ready: the gate failed.");
    expect(record).toMatchObject({ prUrl: PR, sonar: { status: "ERROR" } });
  });

  const configure = (target: string, checkCommands: string[]) =>
    writeFileSync(path.join(target, "stakeout.config.json"), JSON.stringify({ checkCommands }));

  it("opens the pull request when the checks pass, and lists them in it", TIMEOUT, async () => {
    const { root, target, nightDir, options } = setup([["test/a.test.js", passing("a")]]);
    const origin = addOrigin(root, target);
    // Passes only in the package folder, with the kept test there.
    const checks = [`node -e "require('node:fs').readFileSync('test/a.test.js')"`, "node --version"];
    configure(target, checks);
    const gh = fakeGh();

    const record = await runGate({ ...options, run: gh.run });

    expect(git(origin, "rev-parse", "stakeout/n1")).toBe(record?.commit);
    expect(record?.prUrl).toBe(PR);
    expect(record?.checks).toEqual(checks.map((command) => ({ command, ok: true, exitCode: 0 })));
    expect(record?.status).toBeUndefined();
    expect(JSON.parse(readFileSync(path.join(nightDir, "gate.json"), "utf8"))).toEqual(record);
    const body = readFileSync(path.join(nightDir, "pr-body.md"), "utf8");
    for (const command of checks) {
      expect(body).toContain(`Checks run before opening: ${command} ✓`);
    }
  });

  it("pushes nothing when a check fails, and keeps the commit, on a dry run too", TIMEOUT, async () => {
    const failingCheck = `node -e "for (let i = 1; i <= 30; i++) console.log('line ' + i); process.exit(2)"`;
    for (const dryRun of [false, true]) {
      const { root, target, nightDir, options } = setup([["test/a.test.js", passing("a")]]);
      const origin = addOrigin(root, target);
      configure(target, [failingCheck, "node --version"]);
      const gh = fakeGh();
      const lines: string[] = [];

      const gated = runGate({ ...options, dryRun, run: gh.run, log: (line) => lines.push(line) });

      await expect(gated).rejects.toThrow("1 check failed: nothing pushed");
      expect(gh.calls).toEqual([]);
      expect(git(origin, "branch", "--list", "stakeout/*")).toBe("");
      expect(committed(target)).toEqual(["test/a.test.js"]);
      expect(git(target, "branch", "--show-current")).toBe("main");
      const gate = JSON.parse(readFileSync(path.join(nightDir, "gate.json"), "utf8"));
      expect(gate).toMatchObject({
        status: "checks_failed",
        commit: git(target, "rev-parse", "stakeout/n1"),
        checks: [
          { command: failingCheck, ok: false, exitCode: 2 },
          { command: "node --version", ok: true, exitCode: 0 },
        ],
      });
      const tail = Array.from({ length: 20 }, (_, i) => `line ${i + 11}`).join("\n");
      expect(lines).toContain(`checks failed: ${failingCheck} (exit 2)\n${tail}`);
    }
  });

  it("says honestly that SonarQube gave no result in 15 minutes", TIMEOUT, async () => {
    const { root, target, options } = setup([["test/a.test.js", passing("a")]]);
    addOrigin(root, target);
    const gh = fakeGh();
    let clock = 0;
    const record = await runGate({
      ...options,
      run: gh.run,
      fetch: (async () => new Response("", { status: 404 })) as typeof fetch,
      sleep: async (ms) => {
        clock += ms;
      },
      now: () => clock,
      env: { SONAR_PROJECT_KEY: "o_r" },
    });
    expect(clock).toBe(15 * 60_000);
    expect(record?.sonar?.status).toBe("NONE");
    expect(gh.calls[1]?.at(-1)).toContain("no result after 15 minutes (last: HTTP 404)");
  });

  it("prints the command when gh is missing", TIMEOUT, async () => {
    const { root, target, options } = setup([["test/a.test.js", passing("a")]]);
    addOrigin(root, target);
    const gh = fakeGh({
      status: null,
      error: Object.assign(new Error("spawn gh ENOENT"), { code: "ENOENT" }),
    });
    const lines: string[] = [];
    const record = await runGate({ ...options, run: gh.run, log: (line) => lines.push(line) });
    expect(lines.at(-1)).toContain("gh pr create --base main --head stakeout/n1 --title 'Add 1 test");
    expect(record?.prUrl).toBeUndefined();
  });

  it("is a command of the CLI, the only one with a dry run", () => {
    expect(parseCli(["gate", "--night", "n1", "--target", "t", "--dry-run"], {})).toEqual({
      command: "gate",
      night: "n1",
      target: "t",
      dryRun: true,
    });
    expect(() => parseCli(["night", "--target", "t", "--dry-run"], {})).toThrow("usage:");
    expect(parseCli(["gate", "--night", "n1", "--target", "t", "--moved-from", "/o"], {})).toMatchObject({
      movedFrom: "/o",
    });
    expect(() => parseCli(["night", "--target", "t", "--moved-from", "/o"], {})).toThrow("usage:");
  });
});

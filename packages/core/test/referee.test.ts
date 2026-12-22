import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  commandArgv,
  globToRegExp,
  judgeTest,
  lastLines,
  type RefereeOptions,
  type RefereeResult,
  readReport,
  type Survivor,
  survivors,
} from "../src/index.js";
import { sampleReportJson } from "./fixtures.js";
import { SAMPLE_DIR } from "./global-setup.js";

const list = survivors(readReport(sampleReportJson()));
function survivor(id: string): Survivor {
  const found = list.find((s) => s.id === id);
  if (found === undefined) throw new Error(`no survivor ${id}`);
  return found;
}
/** `total < FREE_SHIPPING_FROM` becomes `total <= FREE_SHIPPING_FROM` in `shipping`. */
const boundary = survivor("7");

/** Every file of the sample except node_modules, with its content. */
function snapshot(dir: string, prefix = ""): Record<string, string> {
  const files: Record<string, string> = {};
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules") continue;
    const relative = `${prefix}${entry.name}`;
    if (entry.isDirectory()) {
      Object.assign(files, snapshot(path.join(dir, entry.name), `${relative}/`));
    } else {
      files[relative] = readFileSync(path.join(dir, entry.name), "utf8");
    }
  }
  return files;
}

const header = 'import { expect, it } from "vitest";\nimport { shipping } from "../src/cart.js";\n';

describe("judgeTest on the real sample project", () => {
  let scratchRoot: string;
  let options: RefereeOptions;
  let before: Record<string, string>;
  const timings: string[] = [];
  const judge = async (
    label: string,
    test: { path: string; content: string },
    extra: RefereeOptions = {},
  ) => {
    const result = await judgeTest(SAMPLE_DIR, boundary, test, { ...options, ...extra });
    timings.push(`${label}: ${result.code ?? result.verdict} ${JSON.stringify(result.durationsMs)}`);
    // The scratch copy is gone after every judgement.
    expect(readdirSync(scratchRoot)).toEqual([]);
    return result;
  };

  beforeAll(() => {
    scratchRoot = mkdtempSync(path.join(tmpdir(), "stakeout-referee-test-"));
    options = { scratchRoot, timeoutMs: 30_000 };
    before = snapshot(SAMPLE_DIR);
  });

  afterAll(() => {
    console.info(`Referee timings (ms):\n${timings.join("\n")}`);
    rmSync(scratchRoot, { recursive: true, force: true });
  });

  it("keeps a test that catches the mutant", async () => {
    const result: RefereeResult = await judge("kept", {
      path: "test/shipping-boundary.test.js",
      content: `${header}it("ships free from exactly 50.00", () => {\n  expect(shipping(5000)).toBe(0);\n  expect(shipping(4999)).toBe(500);\n});\n`,
    });
    expect(result).toMatchObject({ verdict: "kept" });
    expect(result.code).toBeUndefined();
    expect(result.reason).toContain("catches mutant 7");
    expect(Object.keys(result.durationsMs).sort()).toEqual([
      "copy",
      "mutant",
      "path_guard",
      "real_code",
      "suite",
    ]);
    // The decider is the whole suite: the sample's own two files plus the new one.
    expect(result.output).toMatch(/Test Files\s+3 passed/);
    expect(result.output.split("\n").length).toBeLessThanOrEqual(40);
  }, 60_000);

  it("refuses a test the mutant also passes", async () => {
    const result = await judge("weak", {
      path: "test/shipping-weak.test.js",
      content: `${header}it("charges shipping on small orders", () => {\n  expect(shipping(1000)).toBe(500);\n});\n`,
    });
    expect(result).toMatchObject({ verdict: "refused", code: "does_not_catch_mutant" });
    expect(result.reason).toBe("The test still passes with mutant 7 (EqualityOperator) applied.");
    expect(result.durationsMs.suite).toBeUndefined();
    expect(result.output).toMatch(/1 passed/);
  }, 60_000);

  it("refuses a test that passes only some of the time", async () => {
    // Math.random() is made to alternate through a counter file, so run 1 passes and run 2 fails.
    const counterDir = mkdtempSync(path.join(tmpdir(), "stakeout-flaky-"));
    try {
      const content = [
        'import { existsSync, readFileSync, writeFileSync } from "node:fs";',
        header,
        "const counter = process.env.STAKEOUT_FLAKY_COUNTER;",
        'const run = existsSync(counter) ? Number(readFileSync(counter, "utf8")) : 0;',
        "writeFileSync(counter, String(run + 1));",
        "Math.random = () => (run % 2 === 0 ? 0.25 : 0.75);",
        'it("ships free from 50.00, sometimes", () => {',
        "  expect(shipping(5000) === 0 && Math.random() < 0.5).toBe(true);",
        "});",
        "",
      ].join("\n");
      const result = await judge(
        "flaky",
        { path: "test/shipping-flaky.test.js", content },
        { env: { ...process.env, STAKEOUT_FLAKY_COUNTER: path.join(counterDir, "count") } },
      );
      expect(result).toMatchObject({ verdict: "refused", code: "flaky_on_real_code" });
      expect(result.reason).toMatch(/^The test passed 1 of 2 runs on the real code/);
      expect(result.output).toMatch(/1 failed/);
      expect(readFileSync(path.join(counterDir, "count"), "utf8")).toBe("2");
    } finally {
      rmSync(counterDir, { recursive: true, force: true });
    }
  }, 60_000);

  it("refuses a test that hangs on the mutant, killing it at the timeout", async () => {
    const content = `${header}it("ships free from 50.00", async () => {\n  if (shipping(5000) !== 0) await new Promise(() => {});\n  expect(shipping(5000)).toBe(0);\n}, 600_000);\n`;
    const result = await judge(
      "hangs",
      { path: "test/shipping-hangs.test.js", content },
      { runs: 1, timeoutMs: 8000 },
    );
    expect(result).toMatchObject({ verdict: "refused", code: "timed_out" });
    expect(result.reason).toBe("The test did not finish within 8000 ms with mutant 7 applied.");
    expect(result.durationsMs.mutant).toBeGreaterThanOrEqual(8000);
    expect(result.durationsMs.mutant).toBeLessThan(8000 + 4000);
  }, 60_000);

  it("refuses a test that always fails on the real code", async () => {
    const result = await judge(
      "failing",
      {
        path: "test/shipping-wrong.test.js",
        content: `${header}it("is wrong", () => {\n  expect(shipping(5000)).toBe(500);\n});\n`,
      },
      { runs: 2 },
    );
    expect(result).toMatchObject({ verdict: "refused", code: "fails_on_real_code" });
    expect(result.reason).toMatch(/^The test fails on the real code in all 2 runs \(last: exit code 1\)/);
  }, 60_000);

  it.each([
    "../evil.test.js",
    "src/cart.js",
    "test/cart.test.js",
    "/tmp/evil.test.js",
    "test/../../evil.test.js",
    "node_modules/x.test.js",
    "test\\evil.test.js",
    "test/notes.md",
    "",
  ])("refuses the test path %j", async (file) => {
    const result = await judge("path", { path: file, content: "throw new Error('never written');\n" });
    expect(result).toMatchObject({ verdict: "refused", code: "outside_test_files" });
    expect(Object.keys(result.durationsMs)).toEqual(["path_guard"]);
  });

  it("left the sample project unchanged", () => {
    expect(snapshot(SAMPLE_DIR)).toEqual(before);
  });
});

describe("judgeTest inputs", () => {
  it("rejects a file command without {file}", async () => {
    await expect(
      judgeTest(
        SAMPLE_DIR,
        boundary,
        { path: "test/a.test.js", content: "" },
        { fileCommand: "npx vitest run" },
      ),
    ).rejects.toThrow("must contain {file}");
  });

  it("rejects a survivor that does not match the source, and still cleans up", async () => {
    const scratchRoot = mkdtempSync(path.join(tmpdir(), "stakeout-referee-test-"));
    try {
      const stale = { ...boundary, original: "something else" };
      // A trivially passing test, so the referee reaches the mutant step quickly.
      const content = 'import { it } from "vitest";\nit("passes", () => {});\n';
      await expect(
        judgeTest(SAMPLE_DIR, stale, { path: "test/a.test.js", content }, { scratchRoot, runs: 1 }),
      ).rejects.toThrow("does not match the report for mutant 7");
      expect(readdirSync(scratchRoot)).toEqual([]);
    } finally {
      rmSync(scratchRoot, { recursive: true, force: true });
    }
  }, 30_000);
});

describe("judgeTest on a package of a workspace", () => {
  let root: string;
  let project: string;
  const survivor: Survivor = {
    id: "1",
    file: "src/add.js",
    mutator: "ArithmeticOperator",
    replacement: "a - b",
    location: { start: { line: 1, column: 36 }, end: { line: 1, column: 41 } },
    original: "a + b",
    coveredBy: [],
  };
  // Stands in for a test run that needs the root's tsconfig: it cannot even start without it.
  const test = {
    path: "test/add.test.js",
    content: [
      'import { strictEqual } from "node:assert";',
      'import { existsSync, readFileSync } from "node:fs";',
      'import { add } from "../src/add.js";',
      'readFileSync("../../tsconfig.base.json");',
      'for (const left of ["../../.git", "../../runs", "../../reports", "../other/.stryker-tmp", "reports"]) {',
      "  strictEqual(existsSync(left), false, left);",
      "}",
      "strictEqual(add(2, 3), 5);",
      "",
    ].join("\n"),
  };
  const judge = (extra: RefereeOptions) =>
    judgeTest(project, survivor, test, {
      fileCommand: "node {file}",
      suiteCommand: "node test/add.test.js",
      runs: 1,
      exclude: [path.join(root, "runs")],
      ...extra,
    });

  beforeAll(() => {
    root = mkdtempSync(path.join(tmpdir(), "stakeout-workspace-"));
    project = path.join(root, "packages/p");
    const files = {
      "tsconfig.base.json": "{}",
      "packages/p/tsconfig.json": '{ "extends": "../../tsconfig.base.json" }',
      "packages/p/package.json": '{ "type": "module" }',
      "packages/p/src/add.js": "export function add(a, b) { return a + b; }\n",
      "packages/p/reports/old.json": "{}",
      "packages/other/.stryker-tmp/x": "",
      ".git/HEAD": "",
      "reports/old.json": "{}",
      "runs/n1/night.log": "",
    };
    for (const [file, content] of Object.entries(files)) {
      mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      writeFileSync(path.join(root, file), content);
    }
  });

  afterAll(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it("keeps a valid test when the workspace root is copied", async () => {
    const result = await judge({ workspaceRoot: "../.." });
    expect(result).toMatchObject({ verdict: "kept" });
  }, 30_000);

  it("refuses it as failing on the real code when only the package is copied", async () => {
    const result = await judge({});
    expect(result).toMatchObject({ verdict: "refused", code: "fails_on_real_code" });
    expect(result.output).toContain("tsconfig.base.json");
  }, 30_000);

  it.each(["src", "../other", "../missing"])("rejects the workspace root %j", async (workspaceRoot) => {
    await expect(judge({ workspaceRoot })).rejects.toThrow("must lead to the project folder");
  });
});

describe("globToRegExp", () => {
  it("matches the default test globs", () => {
    const test = globToRegExp("test/**/*.test.{js,ts,mjs}");
    expect(test.test("test/a.test.js")).toBe(true);
    expect(test.test("test/deep/er/a.test.mjs")).toBe(true);
    expect(test.test("test/a.test.cjs")).toBe(false);
    expect(test.test("src/a.test.js")).toBe(false);
    const anywhere = globToRegExp("**/*.test.{js,ts}");
    expect(anywhere.test("a.test.ts")).toBe(true);
    expect(anywhere.test("src/x/a.test.js")).toBe(true);
    expect(anywhere.test("src/a.js")).toBe(false);
  });

  it("escapes regular expression characters", () => {
    expect(globToRegExp("a.b+(c).js").test("a.b+(c).js")).toBe(true);
    expect(globToRegExp("a.js").test("abjs")).toBe(false);
  });
});

describe("commandArgv", () => {
  it("splits on spaces and keeps quoted parts together", () => {
    expect(commandArgv("npx vitest run")).toEqual(["npx", "vitest", "run"]);
    expect(commandArgv(`node "my runner.js" --reporter='dot'`)).toEqual([
      "node",
      "my runner.js",
      "--reporter=dot",
    ]);
  });

  it("substitutes {file} as one argument, whatever it contains", () => {
    expect(commandArgv("npx vitest run {file}", "test/a b; rm -rf ~.test.js")).toEqual([
      "npx",
      "vitest",
      "run",
      "test/a b; rm -rf ~.test.js",
    ]);
  });

  it("rejects bad templates", () => {
    expect(() => commandArgv("  ")).toThrow("empty");
    expect(() => commandArgv("node 'x")).toThrow("Unclosed");
    expect(() => commandArgv("run {file}")).toThrow("no file was given");
  });
});

describe("lastLines", () => {
  it("keeps the last lines", () => {
    const text = Array.from({ length: 50 }, (_, i) => `line ${i + 1}`).join("\n");
    expect(lastLines(`${text}\n`).split("\n")).toHaveLength(40);
    expect(lastLines(text, 2)).toBe("line 49\nline 50");
    expect(lastLines("a\r\nb\r\n")).toBe("a\nb");
    expect(lastLines("\u001b[32m✓\u001b[39m ok\n")).toBe("✓ ok");
  });
});

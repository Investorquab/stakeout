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
import { functionModel } from "@future-agi/omega-core/testing";
import { openLedger } from "@stakeout/core";
import { afterEach, describe, expect, it } from "vitest";
import { runNight } from "../src/night.js";

const sample = fileURLToPath(new URL("../../../fixtures/sample", import.meta.url));
const temps: string[] = [];

/** A copy of the sample project, and a night folder that already holds its Stryker report. */
function setup() {
  const root = mkdtempSync(path.join(tmpdir(), "stakeout-test-"));
  temps.push(root);
  const target = path.join(root, "sample");
  cpSync(sample, target, {
    recursive: true,
    filter: (source) => !["node_modules", ".stryker-tmp"].includes(path.basename(source)),
  });
  symlinkSync(path.join(sample, "node_modules"), path.join(target, "node_modules"), "junction");
  const runsDir = path.join(root, "runs");
  mkdirSync(path.join(runsDir, "n1"), { recursive: true });
  cpSync(path.join(sample, "reports/mutation/mutation.json"), path.join(runsDir, "n1/mutation.json"));
  return { target, runsDir, night: "n1", scripted: true };
}

afterEach(() => {
  for (const dir of temps.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("the fake writer's paths", () => {
  const writer = fileURLToPath(new URL("./fake-writer.mjs", import.meta.url));
  const task = (id: string) => `Mutant id: ${id}\nMutant key: src/stock.js:18 "onHand <= item.qty"\n`;

  function run(taskFile: string, id = "1", tasksDir: string | undefined = "tasks") {
    const root = mkdtempSync(path.join(tmpdir(), "stakeout-writer-test-"));
    temps.push(root);
    mkdirSync(path.join(root, "tasks"));
    mkdirSync(path.join(root, "test"));
    writeFileSync(path.resolve(root, taskFile), task(id));
    const env = { ...process.env, STAKEOUT_TASKS_DIR: tasksDir && path.join(root, tasksDir) };
    const result = spawnSync(process.execPath, [writer, taskFile], { cwd: root, env, encoding: "utf8" });
    return { ...result, root };
  }

  it("writes the test for a task in the tasks folder", () => {
    const result = run("tasks/1.md");
    expect(result.status).toBe(0);
    expect(existsSync(path.join(result.root, "test/mutant-1.test.js"))).toBe(true);
  });

  it.each(["task.md", "tasks/../task.md", "tasks/1.txt"])("refuses the task file %s", (file) => {
    const result = run(file);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Refused the path");
  });

  it("refuses every task file when no tasks folder is set", () => {
    expect(run("tasks/1.md", "1", "").stderr).toContain("Refused the path");
  });

  it("refuses a mutant id that leads out of test/", () => {
    const result = run("tasks/1.md", "/../../escape");
    expect(result.status).toBe(1);
    expect(existsSync(path.join(result.root, "escape.test.js"))).toBe(false);
  });
});

describe("a scripted night", () => {
  it("judges or skips every survivor, and a rerun does nothing again", { timeout: 240_000 }, async () => {
    const options = setup();
    const result = await runNight(options);
    const { events, finished, totals } = openLedger(result.nightDir).state;

    expect(result.survivorsTotal).toBe(23);
    expect(finished.size).toBe(23);
    expect(totals).toEqual({ kept: 4, refused: 1, skipped: 18 });
    expect(result.totals).toEqual(totals);
    const judged = events.filter((event) => event.type === "mutant_judged");
    const skipped = events.filter((event) => event.type === "mutant_skipped");
    expect(judged).toHaveLength(totals.kept + totals.refused);
    expect(skipped).toHaveLength(totals.skipped);
    expect(skipped.filter((event) => event.harmless)).toHaveLength(1);
    expect(judged.find((event) => event.verdict === "refused")).toMatchObject({
      code: "does_not_catch_mutant",
      attempts: 2,
    });
    // One weak test is refused, then put right on the second attempt.
    expect(judged.filter((event) => event.verdict === "kept" && event.attempts === 2)).toHaveLength(1);
    // 23 triage calls at $0.0001 each.
    expect(result.costUsd).toBeCloseTo(0.0023, 10);
    expect(events.at(-1)?.type).toBe("night_finished");
    expect(existsSync(path.join(result.nightDir, "checkpoints"))).toBe(true);
    // The target is left as it was: kept tests are saved in the night folder.
    expect(existsSync(path.join(options.target, "test/mutant-3.test.js"))).toBe(false);
    expect(existsSync(path.join(result.nightDir, "kept/3/test/mutant-3.test.js"))).toBe(true);

    const again = await runNight(options);
    expect(again.totals).toEqual(totals);
    const after = openLedger(result.nightDir).state.events.slice(events.length);
    expect(after.map((event) => event.type)).toEqual(["process_resumed"]);
    expect(readFileSync(path.join(result.nightDir, "night.log"), "utf8")).toContain(
      "resumed: 23 of 23 done, no mutant was in flight",
    );
  });

  it("retries an unreadable triage answer once, then skips", { timeout: 60_000 }, async () => {
    let calls = 0;
    const model = functionModel({
      id: "triage",
      respond: (_request, context) => {
        calls = context.call;
        return { content: "I think a test would help.", usage: { inputTokens: 1, outputTokens: 1 } };
      },
    });
    const result = await runNight({ ...setup(), model, maxMutants: 1 });

    expect(calls).toBe(2);
    expect(result.totals).toEqual({ kept: 0, refused: 0, skipped: 1 });
    const { events } = openLedger(result.nightDir).state;
    expect(events.find((event) => event.type === "mutant_skipped")).toMatchObject({
      reason: "triage unreadable",
      harmless: false,
    });
    expect(events.some((event) => event.type === "night_finished")).toBe(false);
  });

  it("carries an interrupted mutant on from its checkpoint", { timeout: 240_000 }, async () => {
    const options = { ...setup(), maxMutants: 4 };
    const lines: string[] = [];
    const stopAt = (text: string) => (line: string) => {
      lines.push(line);
      if (line.includes(text)) {
        throw new Error("plug pulled");
      }
    };
    // The fourth survivor's first test is weak; stop as its second attempt starts.
    await expect(runNight({ ...options, onLog: stopAt("writer attempt 2 started") })).rejects.toThrow();
    lines.length = 0;
    const result = await runNight({ ...options, onLog: (line) => lines.push(line) });

    expect(result.finished).toBe(4);
    expect(lines.join("\n")).toContain("was in flight");
    expect(lines.join("\n")).toContain("resumed from its checkpoint");
    expect(lines.join("\n")).not.toContain("writer attempt 1 started");
    expect(lines.join("\n")).not.toContain("triage=");

    // Stopped after the workflow ended but before the ledger heard: nothing is paid for twice.
    const ledger = path.join(result.nightDir, "ledger.jsonl");
    const kept = readFileSync(ledger, "utf8").trimEnd().split("\n");
    const last = kept.findLastIndex((line) => line.includes('"mutant_judged"'));
    writeFileSync(ledger, `${kept.slice(0, last).join("\n")}\n`);
    lines.length = 0;
    const again = await runNight({ ...options, onLog: (line) => lines.push(line) });

    expect(again.totals).toEqual(result.totals);
    expect(again.costUsd).toBeCloseTo(result.costUsd, 10);
    expect(lines.join("\n")).not.toMatch(/writer attempt|triage=/);
  });

  it("refuses a writer that changes an existing file", { timeout: 60_000 }, async () => {
    const options = setup();
    const writer = `require("node:fs").appendFileSync("src/cart.js", "// edited")`;
    const config = { writer: { command: [process.execPath, "-e", writer, "{taskFile}"] } };
    writeFileSync(path.join(options.target, "stakeout.config.json"), JSON.stringify(config));
    const model = functionModel({
      id: "triage",
      respond: () => ({
        content: '{"decision":"write","reason":"r","hint":"h"}',
        usage: { inputTokens: 1, outputTokens: 1 },
      }),
    });
    const result = await runNight({ ...options, scripted: false, model, maxMutants: 1 });

    const { events } = openLedger(result.nightDir).state;
    expect(events.find((event) => event.type === "mutant_judged")).toMatchObject({
      verdict: "refused",
      code: "writer_broke_rules",
      attempts: 2,
    });
  });
});

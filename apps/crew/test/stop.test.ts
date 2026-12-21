import { type ChildProcess, spawn } from "node:child_process";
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
import { parseCli } from "../src/index.js";
import { runNight } from "../src/night.js";
import { collectReport } from "../src/report.js";

const sample = fileURLToPath(new URL("../../../fixtures/sample", import.meta.url));
const cli = fileURLToPath(new URL("../src/index.ts", import.meta.url));
const tsx = new URL("../node_modules/tsx/dist/loader.mjs", import.meta.url).href;
const temps: string[] = [];
const children: ChildProcess[] = [];

/**
 * A temp copy of the sample whose fake writer logs its calls and waits on a flag file for
 * one mutant, with the night's Stryker report already in place.
 */
function setup(waitFor: string) {
  const root = mkdtempSync(path.join(tmpdir(), "stakeout-stop-"));
  temps.push(root);
  const target = path.join(root, "sample");
  cpSync(sample, target, {
    recursive: true,
    filter: (source) => !["node_modules", ".stryker-tmp"].includes(path.basename(source)),
  });
  symlinkSync(path.join(sample, "node_modules"), path.join(target, "node_modules"), "junction");
  const nightDir = path.join(root, "runs/n1");
  mkdirSync(nightDir, { recursive: true });
  cpSync(path.join(sample, "reports/mutation/mutation.json"), path.join(nightDir, "mutation.json"));
  // The fake writer's fixed file names, in a temp dir of this test's own.
  const invocations = path.join(root, "stakeout-fake-invocations-n1");
  const flag = path.join(root, "stakeout-fake-go-n1");
  const env = {
    TMPDIR: root,
    TEMP: root,
    TMP: root,
    FAKE_INVOCATIONS: "1",
    FAKE_WAIT_ID: waitFor,
    FAKE_STRONG_FIRST: "1",
  };
  writeFileSync(path.join(target, "stakeout.config.json"), JSON.stringify({ writer: { env } }));
  return { root, target, nightDir, invocations, flag };
}

type Setup = ReturnType<typeof setup>;

/** `stakeout night --scripted` in a child process. */
function night({ root, target }: Setup) {
  // Its own temp dir, so a killed night's scratch copy is removed with the rest.
  const env: NodeJS.ProcessEnv = { ...process.env, TMPDIR: root };
  delete env.DISCORD_WEBHOOK_URL;
  delete env.STAKEOUT_BUDGET_USD;
  const child = spawn(
    process.execPath,
    ["--import", tsx, cli, "night", "--target", target, "--night", "n1", "--scripted"],
    { cwd: root, env, stdio: "ignore" },
  );
  children.push(child);
  const exit = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((done) => {
    child.on("exit", (code, signal) => done({ code, signal }));
  });
  return { child, exit };
}

async function waitFor(check: () => boolean) {
  const deadline = Date.now() + 120_000;
  while (!check()) {
    if (Date.now() > deadline) {
      throw new Error("timed out waiting");
    }
    await new Promise((done) => setTimeout(done, 50));
  }
}

function calls(file: string): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const id of readFileSync(file, "utf8").trim().split("\n")) {
    counts[id] = (counts[id] ?? 0) + 1;
  }
  return counts;
}

const log = (nightDir: string) => readFileSync(path.join(nightDir, "night.log"), "utf8");

afterEach(() => {
  for (const child of children.splice(0)) {
    child.kill("SIGKILL");
  }
  for (const dir of temps.splice(0)) {
    // Release any writer still waiting.
    writeFileSync(path.join(dir, "stakeout-fake-go-n1"), "");
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
});

describe("stopping a night", () => {
  it("survives the plug being pulled", { timeout: 300_000 }, async () => {
    const run = setup("29");
    const first = night(run);
    await waitFor(() => existsSync(`${run.flag}.waiting`));
    const before = [...openLedger(run.nightDir).state.finished];
    first.child.kill("SIGKILL");
    expect((await first.exit).signal).toBe("SIGKILL");
    writeFileSync(run.flag, "");

    expect((await night(run).exit).code).toBe(0);

    expect(log(run.nightDir)).toContain(`resumed: ${before.length} of 23 done, mutant 29 was in flight`);
    const counts = calls(run.invocations);
    // 3, 7 and 27 had a test written before the kill; the others finished then were only triaged.
    expect(before.filter((id) => counts[id] !== undefined)).toEqual(["3", "7", "27"]);
    for (const id of before) {
      expect(counts[id] ?? 1).toBe(1);
    }
    // 29 was killed mid-call and called again; 46 is refused, then tried once more.
    expect(counts).toEqual({ "3": 1, "7": 1, "27": 1, "29": 2, "46": 2 });

    const { state } = openLedger(run.nightDir);
    expect(state.totals).toEqual({ kept: 4, refused: 1, skipped: 18 });
    expect(state.finished.size).toBe(23);
    expect(state.events.at(-1)?.type).toBe("night_finished");
    const report = collectReport(run.nightDir);
    expect(report.crashes).toBe(1);
    expect(report.costUsd).toBeCloseTo(0.0023, 10);
    expect(report.timeline.map((entry) => entry.label)).toContain("picked up at mutant 29");
  });

  it("finishes the current step on SIGINT, then carries on", { timeout: 300_000 }, async () => {
    const run = setup("7");
    const first = night(run);
    await waitFor(() => existsSync(`${run.flag}.waiting`));
    first.child.kill("SIGINT");
    // Let the signal arrive while the writer is still at work.
    await new Promise((done) => setTimeout(done, 500));
    writeFileSync(run.flag, "");
    expect((await first.exit).code).toBe(0);

    const stopped = openLedger(run.nightDir).state;
    expect(stopped.events.at(-1)).toMatchObject({ type: "night_stopped", reason: "signal" });
    expect(stopped.inFlight).toBe("7");
    expect(log(run.nightDir)).toContain("writer attempt 1 wrote");
    expect(log(run.nightDir)).not.toMatch(/mutant 7 .*referee=/);

    expect((await night(run).exit).code).toBe(0);
    expect(calls(run.invocations)["7"]).toBe(1);
    expect(openLedger(run.nightDir).state.totals).toEqual({ kept: 4, refused: 1, skipped: 18 });
    expect(collectReport(run.nightDir).crashes).toBe(0);
  });

  it("starts no mutant once the budget is spent", { timeout: 120_000 }, async () => {
    const run = setup("none");
    const options = { target: run.target, night: "n1", runsDir: path.dirname(run.nightDir), scripted: true };
    // Triage costs $0.0001 a mutant.
    const result = await runNight({ ...options, budgetUsd: 0.00015 });

    expect(result.stopped).toBe("budget");
    expect(result.finished).toBe(2);
    expect(openLedger(run.nightDir).state.events.at(-1)).toMatchObject({
      type: "night_stopped",
      reason: "budget",
    });
    expect(log(run.nightDir)).toContain("stopped: budget $0.0002 of $0.0001 spent");
  });

  it("takes the budget from --budget, else from the environment", () => {
    const env = { STAKEOUT_BUDGET_USD: "2" };
    const argv = ["night", "--target", "x"];
    expect(parseCli(argv, env)).toMatchObject({ options: { budgetUsd: 2 } });
    expect(parseCli([...argv, "--budget", "0.5"], env)).toMatchObject({ options: { budgetUsd: 0.5 } });
    expect(() => parseCli([...argv, "--budget", "lots"], env)).toThrow("--budget");
  });
});

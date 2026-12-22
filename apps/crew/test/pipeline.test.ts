import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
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
import { reportedCost } from "../src/pipeline.js";

const sample = fileURLToPath(new URL("../../../fixtures/sample", import.meta.url));
const temps: string[] = [];

const sessionUsage = JSON.stringify({
  type: "session_usage",
  data: { cost: { input_tokens: 1200, output_tokens: 300, estimated_usd_micros: 30344 } },
});

afterEach(() => {
  for (const dir of temps.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("reportedCost", () => {
  it("reads Tirion's last session_usage line", () => {
    const earlier = JSON.stringify({ type: "session_usage", data: { cost: { estimated_usd_micros: 1 } } });
    const stdout = [earlier, sessionUsage, '{"type":"result"}', ""].join("\n");
    expect(reportedCost(stdout)).toBe(0.030344);
  });

  it("reads another writer's costUsd line", () => {
    expect(reportedCost('working\n{"costUsd": 0.25}\n')).toBe(0.25);
  });

  it("is 0 when no line gives a cost", () => {
    expect(reportedCost('null\n{"type":"session_usage","data":{}}\nnot json')).toBe(0);
  });
});

/** A copy of the sample project whose Stryker report is already in the night folder. */
function setup() {
  const root = mkdtempSync(path.join(tmpdir(), "stakeout-cost-"));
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
  return { target, runsDir, night: "n1" };
}

const triage = (decision: string) =>
  functionModel({
    id: "triage",
    respond: () => ({
      content: JSON.stringify({ decision, reason: "r", hint: "h" }),
      usage: { inputTokens: 1, outputTokens: 1 },
    }),
  });

describe("a target inside a workspace", () => {
  const fakeWriter = new URL("./fake-writer.mjs", import.meta.url).href;
  const needsBase = 'require("node:fs").readFileSync("../../tsconfig.base.json")';

  /** Runs one mutant of the sample, placed at `packages/sample` of a workspace that holds the runs. */
  async function night(writer: string) {
    const options = setup();
    const root = path.dirname(options.target);
    const target = path.join(root, "packages/sample");
    mkdirSync(path.dirname(target));
    renameSync(options.target, target);
    writeFileSync(path.join(root, "tsconfig.base.json"), "{}");
    const config = {
      workspaceRoot: "../..",
      tests: { suiteCommand: `node -e '${needsBase}'` },
      writer: { command: [process.execPath, "--input-type=module", "-e", writer, "{taskFile}"] },
    };
    writeFileSync(path.join(target, "stakeout.config.json"), JSON.stringify(config));
    const result = await runNight({ ...options, target, model: triage("write"), maxMutants: 1 });
    const { events } = openLedger(result.nightDir).state;
    return events.find((event) => event.type === "mutant_judged");
  }

  // The writer works in the target's place in the copy, with the root's files two levels up.
  const write = [
    'import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";',
    'readFileSync("../../tsconfig.base.json");',
    'if (existsSync("../../runs")) throw new Error("the runs folder was copied");',
    // A session folder of the writer's own, which is not a change.
    'mkdirSync(".tirion"); writeFileSync(".tirion/session", "");',
    `await import(${JSON.stringify(fakeWriter)});`,
  ].join("\n");

  it("gives the writer and the referee the whole workspace", { timeout: 120_000 }, async () => {
    const judged = await night(write);

    expect(judged).toMatchObject({ verdict: "kept", testFile: expect.stringMatching(/^test\//) });
  });

  it.each([
    ['writeFileSync("../../tsconfig.base.json", "[]")', "changed or deleted tsconfig.base.json"],
    ['writeFileSync("../../extra.test.js", "")', "created 2 new files"],
  ])("refuses a writer that also runs %s", { timeout: 60_000 }, async (extra, reason) => {
    const judged = await night(`${write}\n${extra};`);

    expect(judged).toMatchObject({ verdict: "refused", code: "writer_broke_rules" });
    expect(judged).toHaveProperty("reason", expect.stringContaining(reason));
  });
});

describe("a night's cost", () => {
  it("stops on the budget once the writer's session_usage passes it", { timeout: 60_000 }, async () => {
    const options = setup();
    const writer = `console.log(${JSON.stringify(sessionUsage)})`;
    const config = { writer: { command: [process.execPath, "-e", writer, "{taskFile}"] } };
    writeFileSync(path.join(options.target, "stakeout.config.json"), JSON.stringify(config));

    const result = await runNight({ ...options, model: triage("write"), budgetUsd: 0.01 });

    expect(result.stopped).toBe("budget");
    // Two writer attempts on the one mutant.
    expect(result.costUsd).toBeCloseTo(2 * 0.030344, 10);
    const { events } = openLedger(result.nightDir).state;
    expect(events.filter((event) => event.type === "mutant_started")).toHaveLength(1);
    expect(events.at(-1)).toMatchObject({ type: "night_stopped", reason: "budget" });
  });

  it("warns once per night that the triage model has no price", { timeout: 60_000 }, async () => {
    const options = { ...setup(), model: triage("skip") };

    await runNight({ ...options, maxMutants: 2 });
    const { nightDir } = await runNight({ ...options, maxMutants: 3 });

    const log = readFileSync(path.join(nightDir, "night.log"), "utf8");
    expect(log.match(/has no entry in the config "prices" table/g)).toHaveLength(1);
  });
});

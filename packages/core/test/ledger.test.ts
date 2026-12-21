import { appendFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { LEDGER_FILE, type LedgerEvent, openLedger, parseLedger } from "../src/index.js";

let dir: string;
let warnings: string[];
const open = () => openLedger(dir, { warn: (message) => warnings.push(message) });
const lines = () =>
  readFileSync(path.join(dir, LEDGER_FILE), "utf8")
    .split("\n")
    .filter((line) => line !== "");

beforeEach(() => {
  dir = path.join(mkdtempSync(path.join(tmpdir(), "stakeout-ledger-")), "runs", "night-1");
  warnings = [];
});

afterEach(() => {
  rmSync(path.dirname(path.dirname(dir)), { recursive: true, force: true });
});

/** A night that judged mutant 3, skipped 5, refused 7, and was killed while working on 18. */
function killedNight(): void {
  const ledger = open();
  ledger.record({
    type: "night_started",
    target: "fixtures/sample",
    configHash: "abc123",
    survivorsTotal: 23,
  });
  ledger.record({ type: "mutant_started", mutantId: "3" });
  ledger.record({
    type: "mutant_judged",
    mutantId: "3",
    verdict: "kept",
    testFile: "test/subtotal.test.js",
    attempts: 1,
    durationMs: 4200,
    costUsd: 0.012,
  });
  ledger.record({ type: "mutant_skipped", mutantId: "5", reason: "triage: likely harmless" });
  ledger.record({ type: "mutant_started", mutantId: "7" });
  ledger.record({
    type: "mutant_judged",
    mutantId: "7",
    verdict: "refused",
    code: "does_not_catch_mutant",
    testFile: "test/shipping.test.js",
    attempts: 3,
    durationMs: 9100,
  });
  ledger.record({ type: "mutant_started", mutantId: "18" });
  // kill -9 here: mutant_judged for 18 is never written.
}

describe("openLedger", () => {
  it("starts empty and creates its directory", () => {
    const ledger = open();
    expect(ledger.file).toBe(path.join(dir, "ledger.jsonl"));
    expect(ledger.state.events).toEqual([]);
    expect(ledger.state.inFlight).toBeNull();
    expect(ledger.resume()).toBeNull();
    expect(warnings).toEqual([]);
  });

  it("writes one JSON line per event, each with an ISO timestamp", () => {
    const ledger = openLedger(dir, { now: () => new Date("2026-12-17T01:02:03.456Z") });
    const event = ledger.record({ type: "mutant_started", mutantId: "3" });
    expect(event).toEqual({ type: "mutant_started", mutantId: "3", at: "2026-12-17T01:02:03.456Z" });
    killedNight();
    const written = lines().map((line) => JSON.parse(line) as LedgerEvent);
    expect(written).toHaveLength(8);
    for (const { at } of written) {
      expect(new Date(at).toISOString()).toBe(at);
    }
  });

  it("reopens with the finished mutants, totals and the one in flight", () => {
    killedNight();
    const ledger = open();
    expect([...ledger.state.finished].sort()).toEqual(["3", "5", "7"]);
    expect(ledger.state.inFlight).toBe("18");
    expect(ledger.state.totals).toEqual({ kept: 1, refused: 1, skipped: 1 });
    expect(ledger.isFinished("3")).toBe(true);
    expect(ledger.isFinished("5")).toBe(true);
    expect(ledger.isFinished("18")).toBe(false);
    expect(ledger.isFinished("19")).toBe(false);
    expect(ledger.state.events[2]).toMatchObject({ verdict: "kept", costUsd: 0.012, attempts: 1 });
    expect(warnings).toEqual([]);
  });

  it("records a resume after a kill, then carries on", () => {
    killedNight();
    const ledger = open();
    expect(ledger.resume()).toEqual({ type: "process_resumed", finished: 3, inFlight: "18" });
    ledger.record({ type: "mutant_started", mutantId: "18" });
    ledger.record({
      type: "mutant_judged",
      mutantId: "18",
      verdict: "refused",
      code: "timed_out",
      attempts: 1,
      durationMs: 60_000,
    });
    ledger.record({ type: "night_finished" });

    const reopened = open();
    expect(reopened.state.inFlight).toBeNull();
    expect(reopened.state.finished.size).toBe(4);
    expect(reopened.state.totals).toEqual({ kept: 1, refused: 2, skipped: 1 });
    expect(reopened.state.events.map((e) => e.type).slice(-4)).toEqual([
      "process_resumed",
      "mutant_started",
      "mutant_judged",
      "night_finished",
    ]);
  });

  it("ignores a torn last line with a warning and keeps appending cleanly", () => {
    killedNight();
    // The process died while writing the judgement of mutant 18.
    appendFileSync(path.join(dir, LEDGER_FILE), '{"type":"mutant_judged","mutantId":"18","verd');
    const ledger = open();
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain("torn last line 8");
    expect(ledger.state.warnings).toHaveLength(1);
    expect(ledger.state.inFlight).toBe("18");
    expect(ledger.isFinished("18")).toBe(false);

    ledger.resume();
    warnings = [];
    const reopened = open();
    // The torn fragment stays in the file but no longer sits at the end, and is still skipped.
    expect(warnings).toEqual([expect.stringContaining("line 8 of the ledger: it is not valid JSON")]);
    expect(reopened.state.events.at(-1)).toMatchObject({ type: "process_resumed", inFlight: "18" });
    expect(lines()).toHaveLength(9);
  });

  it("does not crash on a ledger made only of garbage", () => {
    const ledger = open();
    writeFileSync(ledger.file, '\u0000\u0000{"type":');
    const reopened = open();
    expect(reopened.state.events).toEqual([]);
    expect(warnings).toHaveLength(1);
  });

  it("counts a mutant judged twice once", () => {
    const ledger = open();
    ledger.record({ type: "mutant_judged", mutantId: "3", verdict: "kept", attempts: 1, durationMs: 1 });
    ledger.record({ type: "mutant_judged", mutantId: "3", verdict: "kept", attempts: 1, durationMs: 1 });
    expect(open().state.totals).toEqual({ kept: 1, refused: 0, skipped: 0 });
  });
});

describe("parseLedger", () => {
  it("skips lines that are JSON but not events", () => {
    const text = [
      JSON.stringify({ type: "night_finished", at: "2026-12-17T00:00:00.000Z" }),
      JSON.stringify({ type: "mutant_started", at: "2026-12-17T00:00:00.000Z" }),
      JSON.stringify({ type: "mutant_judged", mutantId: "1", verdict: "maybe", at: "x" }),
      JSON.stringify({ type: "party", at: "2026-12-17T00:00:00.000Z" }),
      "[]",
      "",
    ].join("\n");
    const { events, warnings: problems } = parseLedger(text);
    expect(events.map((e) => e.type)).toEqual(["night_finished"]);
    expect(problems).toHaveLength(4);
    expect(problems[0]).toBe("Ignoring line 2 of the ledger: it is not a ledger event");
  });
});

import { appendFileSync, closeSync, fsyncSync, mkdirSync, openSync, readFileSync } from "node:fs";
import path from "node:path";
import type { RefusalCode, Verdict } from "./referee.js";

/**
 * The night ledger: an append-only JSON Lines file, `runs/<night-id>/ledger.jsonl`, that
 * lets a restarted night skip the mutants it already finished.
 */

export const LEDGER_FILE = "ledger.jsonl";

/**
 * Why the crew refused a mutant before the referee ran: the test writer did not create exactly
 * one new file, or changed a file it was not asked to.
 */
export type CrewRefusalCode = "writer_broke_rules";

export interface NightStarted {
  type: "night_started";
  target: string;
  configHash: string;
  survivorsTotal: number;
  /** The mutation score of the report the night started from, in percent. */
  scoreBefore?: number;
}

export interface MutantStarted {
  type: "mutant_started";
  mutantId: string;
}

export interface MutantJudged {
  type: "mutant_judged";
  mutantId: string;
  verdict: Verdict;
  /** Why the test was refused; absent when it was kept. */
  code?: RefusalCode | CrewRefusalCode;
  /** The refusal in one line for people; absent when it was kept. */
  reason?: string;
  /** The test file judged, relative to the target; absent when no test was proposed. */
  testFile?: string;
  attempts: number;
  durationMs: number;
  /** Model cost in US dollars, when a model was used. */
  costUsd?: number;
}

export interface MutantSkipped {
  type: "mutant_skipped";
  mutantId: string;
  /** Why it was skipped, e.g. "triage: likely harmless". */
  reason: string;
  /** True when triage judged the mutant equivalent: no test can tell it from the real code. */
  harmless?: boolean;
  /** Model cost in US dollars, when a model was used. */
  costUsd?: number;
}

export interface ProcessResumed {
  type: "process_resumed";
  /** Mutants already judged or skipped when the process restarted. */
  finished: number;
  /** The mutant that was started but not finished when the process stopped, if any. */
  inFlight: string | null;
}

/** The process stopped on purpose before the night was done; a rerun carries on. */
export interface NightStopped {
  type: "night_stopped";
  /** `budget`: the spending limit was reached; `signal`: someone asked it to stop; `limit`: `--max-mutants`. */
  reason: "budget" | "signal" | "limit";
  /** One line for people. */
  detail: string;
}

export interface NightFinished {
  type: "night_finished";
}

export type LedgerEventBody =
  NightStarted | MutantStarted | MutantJudged | MutantSkipped | ProcessResumed | NightStopped | NightFinished;

/** An event as written: its body plus an ISO 8601 timestamp. */
export type LedgerEvent = LedgerEventBody & { at: string };

export const LEDGER_EVENT_TYPES = [
  "night_started",
  "mutant_started",
  "mutant_judged",
  "mutant_skipped",
  "process_resumed",
  "night_stopped",
  "night_finished",
] as const satisfies readonly LedgerEvent["type"][];

export interface LedgerState {
  /** Every event read or written, in order. */
  events: LedgerEvent[];
  /** Ids of mutants judged or skipped. */
  finished: Set<string>;
  /** The mutant started but not yet judged or skipped, if any. */
  inFlight: string | null;
  /** Judged mutants by verdict, plus skipped ones. */
  totals: Record<Verdict | "skipped", number>;
  /** Problems met while reading, such as a torn last line. */
  warnings: string[];
}

export interface Ledger {
  /** The ledger file's path. */
  readonly file: string;
  /** The state, kept current as events are recorded. */
  readonly state: LedgerState;
  isFinished(mutantId: string): boolean;
  /** Appends one event, stamped with the current time, and syncs it to disk. */
  record(event: LedgerEventBody): LedgerEvent;
  /**
   * Writes `process_resumed` when the ledger already had events and returns it;
   * returns null for a fresh ledger.
   */
  resume(): ProcessResumed | null;
}

export interface LedgerOptions {
  /** Receives read warnings. Defaults to `console.warn`. */
  warn?: (message: string) => void;
  /** The clock used for timestamps. */
  now?: () => Date;
}

function emptyState(): LedgerState {
  return {
    events: [],
    finished: new Set(),
    inFlight: null,
    totals: { kept: 0, refused: 0, skipped: 0 },
    warnings: [],
  };
}

function apply(state: LedgerState, event: LedgerEvent): void {
  state.events.push(event);
  switch (event.type) {
    case "mutant_started":
      state.inFlight = event.mutantId;
      break;
    case "mutant_judged":
    case "mutant_skipped":
      // A mutant judged twice (a rerun by hand) still counts once.
      if (!state.finished.has(event.mutantId)) {
        state.finished.add(event.mutantId);
        state.totals[event.type === "mutant_judged" ? event.verdict : "skipped"]++;
      }
      if (state.inFlight === event.mutantId) {
        state.inFlight = null;
      }
      break;
    default:
      break;
  }
}

function isEvent(value: unknown): value is LedgerEvent {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const { type, at, mutantId } = value as Record<string, unknown>;
  if (typeof at !== "string" || !(LEDGER_EVENT_TYPES as readonly unknown[]).includes(type)) {
    return false;
  }
  if (type === "mutant_judged") {
    const verdict = (value as Record<string, unknown>).verdict;
    if (verdict !== "kept" && verdict !== "refused") {
      return false;
    }
  }
  return !String(type).startsWith("mutant_") || typeof mutantId === "string";
}

/** Reads the events of a ledger file's text, skipping (and reporting) lines that do not parse. */
export function parseLedger(text: string): { events: LedgerEvent[]; warnings: string[] } {
  const events: LedgerEvent[] = [];
  const warnings: string[] = [];
  const lines = text.split("\n");
  // Text ending in "\n" leaves an empty last element; text that does not was torn mid-write.
  const torn = lines.at(-1) !== "";
  lines.forEach((line, index) => {
    if (line.trim() === "") {
      return;
    }
    const last = index === lines.length - 1;
    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch {
      warnings.push(
        last && torn
          ? `Ignoring a torn last line ${index + 1} of the ledger (the process likely stopped while writing it)`
          : `Ignoring line ${index + 1} of the ledger: it is not valid JSON`,
      );
      return;
    }
    if (!isEvent(parsed)) {
      warnings.push(`Ignoring line ${index + 1} of the ledger: it is not a ledger event`);
      return;
    }
    events.push(parsed);
  });
  return { events, warnings };
}

function readText(file: string): string {
  try {
    return readFileSync(file, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return "";
    }
    throw error;
  }
}

function appendLine(file: string, line: string): void {
  const fd = openSync(file, "a");
  try {
    appendFileSync(fd, line);
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
}

/**
 * Opens (creating if needed) the ledger in `dir`, usually `runs/<night-id>`, and reads
 * its state. A torn or malformed line is skipped with a warning; it never throws for one.
 */
export function openLedger(dir: string, options: LedgerOptions = {}): Ledger {
  const warn = options.warn ?? ((message: string) => console.warn(message));
  const now = options.now ?? (() => new Date());
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, LEDGER_FILE);
  const text = readText(file);
  const { events, warnings } = parseLedger(text);
  const state = emptyState();
  state.warnings = warnings;
  for (const event of events) {
    apply(state, event);
  }
  for (const message of warnings) {
    warn(`${file}: ${message}`);
  }
  // After a torn line, start the next event on a line of its own.
  let needsNewline = text !== "" && !text.endsWith("\n");

  const record = (body: LedgerEventBody): LedgerEvent => {
    const event = { ...body, at: now().toISOString() } as LedgerEvent;
    appendLine(file, `${needsNewline ? "\n" : ""}${JSON.stringify(event)}\n`);
    needsNewline = false;
    apply(state, event);
    return event;
  };

  return {
    file,
    state,
    isFinished: (mutantId) => state.finished.has(mutantId),
    record,
    resume() {
      if (state.events.length === 0) {
        return null;
      }
      const resumed: ProcessResumed = {
        type: "process_resumed",
        finished: state.finished.size,
        inFlight: state.inFlight,
      };
      record(resumed);
      return resumed;
    },
  };
}

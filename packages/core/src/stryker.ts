import { type Location, sliceLocation } from "./mutant.js";
import { mutationScore } from "./score.js";

/**
 * The parts of Stryker's mutation-testing-report-schema (v2) that Stakeout uses.
 * Fields not listed here are kept on the object but not checked.
 */

export const MUTANT_STATUSES = [
  "Killed",
  "Survived",
  "NoCoverage",
  "Timeout",
  "CompileError",
  "RuntimeError",
  "Ignored",
  "Pending",
] as const;

export type MutantStatus = (typeof MUTANT_STATUSES)[number];

export interface ReportMutant {
  id: string;
  mutatorName: string;
  replacement: string;
  location: Location;
  status: MutantStatus;
  coveredBy?: string[];
  killedBy?: string[];
  statusReason?: string;
}

export interface ReportFile {
  language: string;
  source: string;
  mutants: ReportMutant[];
}

export interface MutationReport {
  schemaVersion: string;
  files: Record<string, ReportFile>;
}

/** A surviving mutant with the source text it replaces. */
export interface Survivor {
  id: string;
  file: string;
  mutator: string;
  replacement: string;
  location: Location;
  /** The exact source text the mutant replaces. */
  original: string;
  /** Ids of the tests that run the mutated code; empty when none do. */
  coveredBy: string[];
}

export interface ReportSummary {
  counts: Record<MutantStatus, number>;
  total: number;
  /** Mutation score in percent, as Stryker computes it. */
  score: number;
}

type Json = Record<string, unknown>;

function isObject(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function fail(path: string, problem: string): never {
  throw new Error(`Invalid Stryker report: ${path} ${problem}`);
}

function field(object: Json, key: string, path: string): unknown {
  const value = object[key];
  if (value === undefined) {
    fail(`${path}.${key}`, "is missing");
  }
  return value;
}

function stringField(object: Json, key: string, path: string): string {
  const value = field(object, key, path);
  if (typeof value !== "string") {
    fail(`${path}.${key}`, `must be a string, got ${typeof value}`);
  }
  return value;
}

function objectField(object: Json, key: string, path: string): Json {
  const value = field(object, key, path);
  if (!isObject(value)) {
    fail(`${path}.${key}`, "must be an object");
  }
  return value;
}

function arrayField(object: Json, key: string, path: string): unknown[] {
  const value = field(object, key, path);
  if (!Array.isArray(value)) {
    fail(`${path}.${key}`, "must be an array");
  }
  return value;
}

function optionalStrings(object: Json, key: string, path: string): void {
  const value = object[key];
  if (value === undefined) {
    return;
  }
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    fail(`${path}.${key}`, "must be an array of strings");
  }
}

function checkPosition(location: Json, key: "start" | "end", path: string): void {
  const position = objectField(location, key, path);
  for (const coordinate of ["line", "column"]) {
    const value = field(position, coordinate, `${path}.${key}`);
    if (typeof value !== "number" || !Number.isInteger(value) || value < 1) {
      fail(`${path}.${key}.${coordinate}`, "must be a positive integer");
    }
  }
}

function checkMutant(mutant: unknown, path: string): void {
  if (!isObject(mutant)) {
    fail(path, "must be an object");
  }
  stringField(mutant, "id", path);
  stringField(mutant, "mutatorName", path);
  stringField(mutant, "replacement", path);
  const location = objectField(mutant, "location", path);
  checkPosition(location, "start", `${path}.location`);
  checkPosition(location, "end", `${path}.location`);
  const status = stringField(mutant, "status", path);
  if (!(MUTANT_STATUSES as readonly string[]).includes(status)) {
    fail(`${path}.status`, `has unknown value "${status}"`);
  }
  optionalStrings(mutant, "coveredBy", path);
  optionalStrings(mutant, "killedBy", path);
  if (mutant.statusReason !== undefined && typeof mutant.statusReason !== "string") {
    fail(`${path}.statusReason`, "must be a string");
  }
}

/**
 * Checks that `json` (a parsed Stryker JSON report) has the shape Stakeout relies on.
 * Throws an error naming the first missing or malformed field.
 */
export function readReport(json: unknown): MutationReport {
  if (!isObject(json)) {
    fail("report", "must be an object");
  }
  stringField(json, "schemaVersion", "report");
  const files = objectField(json, "files", "report");
  for (const [name, file] of Object.entries(files)) {
    const path = `report.files[${JSON.stringify(name)}]`;
    if (!isObject(file)) {
      fail(path, "must be an object");
    }
    stringField(file, "language", path);
    stringField(file, "source", path);
    arrayField(file, "mutants", path).forEach((mutant, index) => {
      checkMutant(mutant, `${path}.mutants[${index}]`);
    });
  }
  return json as unknown as MutationReport;
}

/** Every mutant that survived the tests, in report order, with the source text it replaces. */
export function survivors(report: MutationReport): Survivor[] {
  const result: Survivor[] = [];
  for (const [file, { source, mutants }] of Object.entries(report.files)) {
    for (const mutant of mutants) {
      if (mutant.status !== "Survived") {
        continue;
      }
      result.push({
        id: mutant.id,
        file,
        mutator: mutant.mutatorName,
        replacement: mutant.replacement,
        location: mutant.location,
        original: sliceLocation(source, mutant.location),
        coveredBy: mutant.coveredBy ?? [],
      });
    }
  }
  return result;
}

/** Mutant counts by status, the total and the mutation score. */
export function summary(report: MutationReport): ReportSummary {
  const counts = Object.fromEntries(MUTANT_STATUSES.map((status) => [status, 0])) as Record<
    MutantStatus,
    number
  >;
  let total = 0;
  for (const file of Object.values(report.files)) {
    for (const mutant of file.mutants) {
      counts[mutant.status]++;
      total++;
    }
  }
  return {
    counts,
    total,
    score: mutationScore(counts.Killed, counts.Survived, counts.Timeout, counts.NoCoverage),
  };
}

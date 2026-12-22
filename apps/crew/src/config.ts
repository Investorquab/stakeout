import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  DEFAULT_FILE_COMMAND,
  DEFAULT_SUITE_COMMAND,
  DEFAULT_TEST_GLOBS,
  resolveWorkspace,
} from "@stakeout/core";

/** The crew's settings for one target project, read from `stakeout.config.json` in it. */

export const CONFIG_FILE = "stakeout.config.json";

export interface ModelPrice {
  inputPerMillionUsd: number;
  outputPerMillionUsd: number;
}

export interface CrewConfig {
  /**
   * The folder the scratch copies are made of, as a path from the target: `"."` or a folder above it,
   * such as `"../.."` for a package of a monorepo that needs files from its root.
   */
  workspaceRoot: string;
  /** Commands the Gatekeeper runs in the target before it pushes; all must pass. */
  checkCommands?: string[];
  tests: {
    /** Runs one test file; `{file}` becomes its path. */
    fileCommand: string;
    /** Runs the whole suite. */
    suiteCommand: string;
    /** Globs a new test file must match. */
    globs: string[];
  };
  stryker: {
    /** Runs Stryker in the target. */
    command: string;
    /** Where Stryker writes its JSON report, relative to the target. */
    report: string;
  };
  writer: {
    /** The test writer's argv; `{taskFile}` becomes the task file's absolute path. */
    command: string[];
    /** Names of host variables the writer gets; it gets nothing else but PATH, HOME and temp dirs. */
    passEnv: string[];
    /** Fixed variables for the writer. */
    env: Record<string, string>;
    timeoutMs: number;
  };
  referee: {
    /** Runs on the real code; all must pass. */
    runs: number;
    /** Timeout per test run. */
    timeoutMs: number;
  };
  /** USD per million tokens by model name, for models whose server reports no cost. */
  prices: Record<string, ModelPrice>;
}

export const DEFAULT_WRITER_MODEL = "~anthropic/claude-sonnet-latest";

/** The writer's argv for one task: fills `{taskFile}`, and `{writerModel}` from `STAKEOUT_WRITER_MODEL`. */
export function writerArgv(command: string[], taskFile: string, env: NodeJS.ProcessEnv): string[] {
  const writerModel = env.STAKEOUT_WRITER_MODEL || DEFAULT_WRITER_MODEL;
  return command.map((token) =>
    token.replaceAll("{writerModel}", () => writerModel).replaceAll("{taskFile}", () => taskFile),
  );
}

export const DEFAULT_CONFIG: CrewConfig = {
  workspaceRoot: ".",
  tests: {
    fileCommand: DEFAULT_FILE_COMMAND,
    suiteCommand: DEFAULT_SUITE_COMMAND,
    globs: [...DEFAULT_TEST_GLOBS],
  },
  stryker: {
    command: "npx stryker run",
    report: "reports/mutation/mutation.json",
  },
  writer: {
    // Unattended: nobody answers a permission prompt, and the run is bounded.
    command: [
      "tirion",
      "--prompt",
      "@{taskFile}",
      "--format",
      "jsonl",
      "--access",
      "workspace",
      "--allow-network",
      "--prompt-permission-mode",
      "allow-and-record",
      "--build-base-model",
      "{writerModel}",
      "--timeout",
      "420",
      "--max-model-requests",
      "25",
    ],
    passEnv: [
      "NOUS_API_KEY",
      "NODE_USE_ENV_PROXY",
      "HTTPS_PROXY",
      "HTTP_PROXY",
      "NO_PROXY",
      "SSL_CERT_FILE",
      "NODE_EXTRA_CA_CERTS",
    ],
    env: {},
    // Longer than the writer's own `--timeout`, so it can end itself and report its cost.
    timeoutMs: 480_000,
  },
  referee: {
    runs: 3,
    timeoutMs: 60_000,
  },
  prices: {
    "~anthropic/claude-haiku-latest": { inputPerMillionUsd: 0.1, outputPerMillionUsd: 0.5 },
    "~anthropic/claude-sonnet-latest": { inputPerMillionUsd: 2, outputPerMillionUsd: 10 },
  },
};

type Json = Record<string, unknown>;

function isObject(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function problem(where: string, text: string): never {
  throw new Error(`${CONFIG_FILE}: ${where} ${text}`);
}

function section(json: Json, key: string): Json {
  const value = json[key];
  if (value === undefined) {
    return {};
  }
  if (!isObject(value)) {
    problem(key, "must be an object");
  }
  return value;
}

function stringOr(json: Json, key: string, where: string, fallback: string): string {
  const value = json[key];
  if (value === undefined) {
    return fallback;
  }
  if (typeof value !== "string" || value.trim() === "") {
    problem(where === "" ? key : `${where}.${key}`, "must be a non-empty string");
  }
  return value;
}

function stringsOr(json: Json, key: string, where: string, fallback: string[], nonEmpty: boolean): string[] {
  const value = json[key];
  if (value === undefined) {
    return [...fallback];
  }
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    problem(`${where}.${key}`, "must be an array of strings");
  }
  if (nonEmpty && value.length === 0) {
    problem(`${where}.${key}`, "must not be empty");
  }
  return value as string[];
}

/** Left out when unset, so the config hash of a night that was started without it stays the same. */
function checkCommandsOf(json: Json): Pick<CrewConfig, "checkCommands"> {
  const value = json.checkCommands;
  if (value === undefined) {
    return {};
  }
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string" || item.trim() === "")) {
    problem("checkCommands", "must be an array of non-empty strings");
  }
  return { checkCommands: value as string[] };
}

function positiveOr(json: Json, key: string, where: string, fallback: number): number {
  const value = json[key];
  if (value === undefined) {
    return fallback;
  }
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1) {
    problem(`${where}.${key}`, "must be a positive integer");
  }
  return value;
}

function envOr(json: Json, key: string, where: string): Record<string, string> {
  const value = json[key];
  if (value === undefined) {
    return {};
  }
  if (!isObject(value) || Object.values(value).some((item) => typeof item !== "string")) {
    problem(`${where}.${key}`, "must be an object of strings");
  }
  return value as Record<string, string>;
}

function pricesOf(json: Json): Record<string, ModelPrice> {
  const prices: Record<string, ModelPrice> = {};
  for (const [model, price] of Object.entries(section(json, "prices"))) {
    if (
      !isObject(price) ||
      typeof price.inputPerMillionUsd !== "number" ||
      typeof price.outputPerMillionUsd !== "number"
    ) {
      problem(`prices.${model}`, "must have inputPerMillionUsd and outputPerMillionUsd numbers");
    }
    prices[model] = {
      inputPerMillionUsd: price.inputPerMillionUsd,
      outputPerMillionUsd: price.outputPerMillionUsd,
    };
  }
  return prices;
}

/** Reads a config object, filling in the defaults; throws naming the first bad field. */
export function parseConfig(json: unknown): CrewConfig {
  if (!isObject(json)) {
    problem("the file", "must hold a JSON object");
  }
  const tests = section(json, "tests");
  const stryker = section(json, "stryker");
  const writer = section(json, "writer");
  const referee = section(json, "referee");
  const defaults = DEFAULT_CONFIG;
  const command = stringsOr(writer, "command", "writer", defaults.writer.command, true);
  if (!command.some((token) => token.includes("{taskFile}"))) {
    problem("writer.command", "must contain {taskFile}");
  }
  return {
    workspaceRoot: stringOr(json, "workspaceRoot", "", defaults.workspaceRoot),
    ...checkCommandsOf(json),
    tests: {
      fileCommand: stringOr(tests, "fileCommand", "tests", defaults.tests.fileCommand),
      suiteCommand: stringOr(tests, "suiteCommand", "tests", defaults.tests.suiteCommand),
      globs: stringsOr(tests, "globs", "tests", defaults.tests.globs, true),
    },
    stryker: {
      command: stringOr(stryker, "command", "stryker", defaults.stryker.command),
      report: stringOr(stryker, "report", "stryker", defaults.stryker.report),
    },
    writer: {
      command,
      passEnv: stringsOr(writer, "passEnv", "writer", defaults.writer.passEnv, false),
      env: envOr(writer, "env", "writer"),
      timeoutMs: positiveOr(writer, "timeoutMs", "writer", defaults.writer.timeoutMs),
    },
    referee: {
      runs: positiveOr(referee, "runs", "referee", defaults.referee.runs),
      timeoutMs: positiveOr(referee, "timeoutMs", "referee", defaults.referee.timeoutMs),
    },
    prices: { ...defaults.prices, ...pricesOf(json) },
  };
}

/** The target's config (defaults when it has no config file) and a hash of it for the ledger. */
export function loadConfig(target: string): { config: CrewConfig; hash: string } {
  let text: string | undefined;
  try {
    text = readFileSync(path.join(target, CONFIG_FILE), "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      throw error;
    }
  }
  let json: unknown = {};
  if (text !== undefined) {
    try {
      json = JSON.parse(text);
    } catch (error) {
      problem("the file", `is not valid JSON (${(error as Error).message})`);
    }
  }
  const config = parseConfig(json);
  if (config.workspaceRoot !== DEFAULT_CONFIG.workspaceRoot) {
    try {
      resolveWorkspace(target, config.workspaceRoot);
    } catch (error) {
      throw new Error(`${CONFIG_FILE}: ${(error as Error).message}`);
    }
  }
  const hash = createHash("sha256").update(JSON.stringify(config)).digest("hex").slice(0, 16);
  return { config, hash };
}

/** Where the live models are, from the environment. */
export interface ModelSettings {
  baseUrl: string;
  apiKey: string;
  triageModel: string;
  reportModel: string;
}

export const MODEL_ENV_VARS = [
  "NOUS_BASE_URL",
  "NOUS_API_KEY",
  "STAKEOUT_TRIAGE_MODEL",
  "STAKEOUT_REPORT_MODEL",
] as const;

/** Reads the model settings; throws naming every variable that is missing. */
export function modelSettings(env: NodeJS.ProcessEnv): ModelSettings {
  const missing = MODEL_ENV_VARS.filter((name) => !env[name]);
  if (missing.length > 0) {
    throw new Error(`Set ${missing.join(", ")} to run with live models, or pass --scripted.`);
  }
  return {
    baseUrl: env.NOUS_BASE_URL ?? "",
    apiKey: env.NOUS_API_KEY ?? "",
    triageModel: env.STAKEOUT_TRIAGE_MODEL ?? "",
    reportModel: env.STAKEOUT_REPORT_MODEL ?? "",
  };
}

/** The spending limit from `STAKEOUT_BUDGET_USD`, or undefined when it is unset. */
export function budgetFromEnv(env: NodeJS.ProcessEnv): number | undefined {
  const raw = env.STAKEOUT_BUDGET_USD;
  if (raw === undefined || raw.trim() === "") {
    return undefined;
  }
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`STAKEOUT_BUDGET_USD must be a number of US dollars, got ${JSON.stringify(raw)}`);
  }
  return value;
}

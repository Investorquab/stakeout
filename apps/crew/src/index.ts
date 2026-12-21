import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { VERSION } from "@mutant-night/core";
import { type NightOptions, runNight } from "./night.js";

export const USAGE = "usage: mutant-night night --target <dir> [--night <id>] [--max-mutants N] [--scripted]";

export function banner(): string {
  return `mutant-night ${VERSION}`;
}

/** The options of `mutant-night night`; throws with the usage line on anything else. */
export function parseCli(argv: string[]): NightOptions {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      target: { type: "string" },
      night: { type: "string" },
      "max-mutants": { type: "string" },
      scripted: { type: "boolean" },
    },
  });
  if (positionals.length !== 1 || positionals[0] !== "night" || !values.target) {
    throw new Error(USAGE);
  }
  const max = values["max-mutants"] === undefined ? undefined : Number(values["max-mutants"]);
  if (max !== undefined && (!Number.isInteger(max) || max < 1)) {
    throw new Error(`--max-mutants must be a positive integer\n${USAGE}`);
  }
  return { target: values.target, night: values.night, maxMutants: max, scripted: values.scripted };
}

function isMain(): boolean {
  const entry = process.argv[1];
  if (entry === undefined) {
    return false;
  }
  try {
    return realpathSync(entry) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

async function main(argv: string[]): Promise<void> {
  if (argv.length === 0) {
    console.log(`${banner()}\n${USAGE}`);
    return;
  }
  const result = await runNight({ ...parseCli(argv), onLog: (line) => console.log(line) });
  const { kept, refused, skipped } = result.totals;
  console.log(
    `${result.finished} of ${result.survivorsTotal} survivors done: ${kept} kept, ${refused} refused, ${skipped} skipped, $${result.costUsd.toFixed(4)}. See ${result.nightDir}`,
  );
}

if (isMain()) {
  main(process.argv.slice(2)).catch((error: Error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

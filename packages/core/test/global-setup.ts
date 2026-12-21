import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** The real sample project the referee tests run against. */
export const SAMPLE_DIR = fileURLToPath(new URL("../../../fixtures/sample/", import.meta.url));

/** Installs the sample project's dependencies once, when they are missing. */
export default function setup(): void {
  if (existsSync(path.join(SAMPLE_DIR, "node_modules"))) {
    return;
  }
  // pnpm sets this to its own CLI script in the scripts it runs, so nothing is looked up on PATH.
  const pnpmCli = process.env.npm_execpath;
  if (pnpmCli === undefined || !path.isAbsolute(pnpmCli) || !path.basename(pnpmCli).startsWith("pnpm")) {
    throw new Error(`${SAMPLE_DIR} has no node_modules; run the tests with \`pnpm test\` to install them`);
  }
  const result = spawnSync(
    process.execPath,
    [pnpmCli, "install", "--ignore-workspace", "--frozen-lockfile"],
    {
      cwd: SAMPLE_DIR,
      stdio: "inherit",
    },
  );
  if (result.status !== 0) {
    throw new Error(
      `pnpm install in ${SAMPLE_DIR} failed (${result.error?.message ?? `exit ${result.status}`})`,
    );
  }
}

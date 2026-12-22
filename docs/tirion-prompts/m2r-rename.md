Small, mechanical job: rename the project from "Mutant Night" to "Stakeout". Budget is tight: use grep/sed, don't explore beyond what the rename touches. `pnpm check` must pass at the end. Do not commit.

1. Package names `@mutant-night/core` → `@stakeout/core`, `@mutant-night/crew` → `@stakeout/crew` (package.json files, imports, tsconfig paths if any, then `pnpm install` to refresh the lockfile). Root package name → `stakeout`.
2. CLI command and bin `mutant-night` → `stakeout` (usage text, banner, tests).
3. Config file name `mutant-night.config.json` → `stakeout.config.json` (constant, the sample fixture's file via `git mv`, tests).
4. Env vars `MN_*` → `STAKEOUT_*` (code, `.env.example`, tests). Temp dir prefixes `mutant-night-` → `stakeout-`.
5. Prose: "Mutant Night" → "Stakeout" in README, comments and log text. Leave `private/` alone.
6. SonarQube issue typescript:S4036 at `packages/core/test/global-setup.ts:14` ("Make sure the PATH variable only contains fixed, unwriteable directories"): fix it properly, e.g. run the package manager by absolute path (`process.execPath` with the resolved pnpm/npm CLI script) instead of relying on PATH lookup. Don't suppress it.
7. Add `sonar-project.properties`? No: SonarQube Cloud uses Automatic Analysis here. Skip.

Report: the files changed and the final `pnpm check` result.

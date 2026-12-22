Set up this empty repository as the start of "Mutant Night", a TypeScript pnpm monorepo. Do only the skeleton described here; no features yet.

Mutant Night is an overnight crew of AI agents (built on Omega, @future-agi/omega-core) that runs mutation testing (Stryker) on a JS/TS repository, finds mutants the tests let through, has a coding agent write tests that catch them, keeps a test only if it passes on the real code and fails on the mutant, and leaves a morning report.

Create:
1. Root `package.json`: name "mutant-night", private, `"packageManager": "pnpm@10.28.0"`, `"engines": { "node": ">=22.18" }`, `"type": "module"`. Scripts: `lint` (biome check .), `format` (biome check --write .), `typecheck` (pnpm -r typecheck), `test` (pnpm -r test), `build` (pnpm -r build), `check` (pnpm lint && pnpm typecheck && pnpm test && pnpm build). devDependencies: @biomejs/biome, typescript (^5.9), vitest (^3.2).
2. `pnpm-workspace.yaml` with packages `apps/*` and `packages/*`.
3. `tsconfig.base.json`: strict, ES2023, module NodeNext, moduleResolution NodeNext, noUncheckedIndexedAccess, exactOptionalPropertyTypes false, skipLibCheck.
4. `biome.json`: recommended rules, 2-space indent, line width 110, ignore node_modules, dist, coverage, reports, runs, private, .stryker-tmp.
5. `packages/core`: package `@mutant-night/core`, `src/index.ts` exporting a `VERSION` constant and a small pure function `mutationScore(killed: number, survived: number, timeout: number, noCoverage: number): number` that returns the Stryker-style score as a percentage with two decimals (killed + timeout over all four; 0 when there are none). Tests in `test/score.test.ts` covering the normal case, all-killed, nothing, and rounding. Scripts: typecheck (tsc --noEmit), test (vitest run), build (tsc -p tsconfig.build.json emitting to dist).
6. `apps/crew`: package `@mutant-night/crew`, depends on `@mutant-night/core` (workspace:*), `src/index.ts` that prints `mutant-night <VERSION>`; same scripts; one test.
7. `.gitignore`: node_modules, dist, coverage, reports, .stryker-tmp, `private/`, `.env`, `.env.*` but not `.env.example`, `*.sqlite`, `*.sqlite-*`, `runs/*/work/`, `.tirion/`, `.DS_Store`.
8. `.env.example` at the root, every line commented, with empty values: NOUS_API_KEY (Nous Research key, used by Tirion and the Omega agents), NOUS_BASE_URL (default https://inference-api.nousresearch.com/v1), MN_TRIAGE_MODEL, MN_WRITER_MODEL, SONAR_TOKEN, SONAR_ORGANIZATION, SONAR_PROJECT_KEY, GITHUB_TOKEN (scoped to the target repository only), DISCORD_WEBHOOK_URL, MN_BUDGET_USD.
9. `LICENSE`: MIT, copyright 2026 Investorquab.
10. Leave README.md as it is.

Then run `pnpm install` and `pnpm check` and fix anything until check passes. Do not commit; I will review and commit. Do not create files outside this list except lockfile and tsconfig.build.json files.

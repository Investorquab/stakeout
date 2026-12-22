Next step for Mutant Night (read the repo first; it is a pnpm TypeScript monorepo; keep its style; `pnpm check` must pass at the end; do not commit).

Build the first real part of `packages/core`: reading Stryker results and applying one mutant to source code. No models, no network.

1. A sample target project at `fixtures/sample/` (not a workspace package: add `fixtures/**` to pnpm-workspace exclusions if needed, and exclude it from biome if its style differs). It is a tiny plain-JS ESM library with vitest tests that are deliberately weak, the kind real projects have:
   - `src/cart.js`: `subtotal(items)`, `applyDiscount(total, code)` (codes: SAVE10 = 10% off, FREESHIP removes a 5.00 shipping fee if total >= 50, unknown code leaves total as is), `shipping(total)` (5.00 below 50, else 0), `total(items, code)`. Money in integer cents.
   - `src/stock.js`: `canFulfil(stock, items)` and `reserve(stock, items)` returning a new stock map, throwing on a shortfall.
   - `test/*.test.js`: tests that run every function (high line coverage) but with weak assertions (for example only checking a result is a number, or one happy path), so that many mutants survive.
   - its own `package.json` (type module, vitest + @stryker-mutator/core + @stryker-mutator/vitest-runner as devDependencies, scripts test and mutate) and `stryker.config.json` (testRunner vitest, plugins ["@stryker-mutator/vitest-runner"], coverageAnalysis perTest, reporters json + clear-text, jsonReporter fileName reports/mutation/mutation.json).
   - Install it with its own `pnpm install --ignore-workspace` in that folder, run Stryker once, and copy the real report to `packages/core/test/fixtures/sample-mutation.json` together with copies of the two source files it refers to, so core's tests run on real Stryker output.

2. `packages/core/src/stryker.ts`:
   - Types for the parts of Stryker's mutation-testing-report-schema (v2) we use: files → mutants with id, mutatorName, replacement, location {start {line, column}, end {line, column}}, status, coveredBy, killedBy, statusReason.
   - `readReport(json: unknown)`: validates the shape and throws a clear error naming the first missing field.
   - `survivors(report)`: every mutant with status "Survived", as `{ id, file, mutator, replacement, location, original, coveredBy }`, where `original` is the exact source text the mutant replaces (read from the report's `source` for that file).
   - `summary(report)`: counts by status, plus the score using the existing `mutationScore`.

3. `packages/core/src/mutant.ts`:
   - `applyMutant(source: string, location, replacement): string`. Stryker's lines and columns are 1-based. Check the column convention against the real fixture: applying every mutant from the fixture must replace exactly the text the report's `original` slice identifies, and a test must assert this for every mutant in the fixture.
   - `mutantDiff(file, source, mutant)`: a short unified-style diff (a few lines of context) for reports and prompts.

4. Tests in `packages/core/test/` for all of the above, using the real fixture (counts must match what Stryker printed). Also test the error path of readReport.

Run `pnpm check` until it passes. Report the sample's mutation score and survivor count.

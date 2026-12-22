Next step for Mutant Night (read the repo and its existing core code first; keep the style; `pnpm check` must pass; do not commit).

Build two more parts of `packages/core`. No models, no network.

## A. The Referee (`src/referee.ts`): decides, with no model, whether a proposed test is kept.

Input: the target project's directory, a survivor (from `survivors()`), a proposed test file path (relative to the project) and its full content, the test command template, and options (runs on real code, default 3; timeout per run, default 60 s).

Steps, in this order, each in a fresh scratch copy of the project (copy everything except node_modules, reports, .stryker-tmp, .git and coverage; symlink every node_modules directory instead of copying it):
1. **Path guard:** the test path must be relative, stay inside the project, match the project's test globs (option, default `test/**/*.test.{js,ts,mjs}` and `**/*.test.{js,ts}`), and must not overwrite an existing file. Otherwise refuse with `outside_test_files`.
2. **Real code, N runs:** write the test file and run only that file N times. All N must exit 0. If none pass: `fails_on_real_code`. If some pass and some fail: `flaky_on_real_code`.
3. **Mutant:** apply the survivor with `applyMutant` to its source file in the scratch copy, run only the new test file once. It must exit non-zero within the timeout. Exit 0: `does_not_catch_mutant`. Timeout: `timed_out` (a timeout never counts as catching it).
4. **Whole suite:** restore the original source, run the whole test suite once with the new file in place. It must exit 0, otherwise `breaks_suite`.
5. Kept: return `{ verdict: "kept", ... }`.

Every result carries: verdict, reason code (for refusals), a one-line human reason, the duration of each step, and the last 40 lines of output of the step that decided it. The scratch copy is always deleted, also on errors.

The test command is a template such as `npx vitest run {file}` for one file and `npx vitest run` for the suite; both come from options. Run commands with `child_process.spawn` (no shell string concatenation with untrusted input: split the template into argv and substitute `{file}` as one argument), with the timeout killing the whole process group.

## B. The night ledger (`src/ledger.ts`): what makes a restart skip finished work.

An append-only JSON Lines file, `runs/<night-id>/ledger.jsonl`. Events: `night_started` (target, config hash, survivors total), `mutant_started` (mutant id), `mutant_judged` (mutant id, verdict, reason code, test file, attempts, duration, model cost if any), `mutant_skipped` (id, reason, e.g. triage said likely harmless), `process_resumed` (how many mutants were already done, which mutant was in flight when it stopped), `night_finished`.
- Each append is one line, written with `fs.appendFileSync` then `fsyncSync` on the file descriptor, so a kill -9 can lose at most the line being written; a torn last line is ignored on read with a warning, never crashes.
- `openLedger(dir)` returns the state: which mutant ids are finished (judged or skipped), which one was started but not finished (in flight), totals by verdict.
- `isFinished(id)`, `record(event)`, and `resume()` which writes `process_resumed` when the file already had events.
- Every event has an ISO timestamp.

## Tests
- Referee, on the real sample project in `fixtures/sample` (install its dependencies once in a vitest globalSetup with `pnpm install --ignore-workspace --frozen-lockfile` if `fixtures/sample/node_modules` is missing): pick a real survivor from the copied report, e.g. one in `applyDiscount` or `shipping`, and check four outcomes: a proper test that catches it is `kept`; a weak test is `does_not_catch_mutant`; a test with `Math.random() < 0.5` in its assertion is `flaky_on_real_code` (make it deterministic for the test: use a counter file or env var so runs alternate); a path like `../evil.test.js` or `src/cart.js` is `outside_test_files`. Also check the scratch copy is removed and the original fixture files are unchanged afterwards.
- Ledger: write events, reopen, check finished/in-flight sets; simulate a torn last line; simulate a kill between `mutant_started` and `mutant_judged` and check that mutant is reported in flight and the earlier ones finished.
Run `pnpm check` until it passes and report the referee timings you saw.

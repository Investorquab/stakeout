You are in Owo-ledger (a pnpm monorepo), on branch stakeout/2026-12-22-vps-core. That branch adds 335 test files under packages/core/test/ written overnight by Stakeout; each one catches one mutant. SonarQube's quality gate on the pull request fails on one condition: duplicated lines on new code are 12.4% (limit 3%). Your job: remove the duplication WITHOUT changing what any test checks.

Rules:
- Only touch files under packages/core/test/ that this branch added (`git diff --name-only main -- packages/core/test`), plus new helper files you create under packages/core/test/helpers/. Never edit packages/core/src/, existing tests that were on main, configs or package.json.
- Move repeated setup (rate tables, wallets, legs, transaction builders, CSV fixtures, repeated arrange blocks) into a few helper modules in packages/core/test/helpers/ (e.g. uk-2026.ts, ng-2026.ts, fx.ts) and import them. Parameterise where tests differ only in values.
- Keep every test's `it(...)` name, its inputs and every `expect` exactly as they are. Do not delete, merge, skip or weaken any test. Do not add .only/.skip.
- Biggest offenders first (lines duplicated, file):
35	packages/core/test/uk-2026-rules.stakeout-796.test.ts
33	packages/core/test/uk-2026-unpriced.stakeout-848.test.ts
33	packages/core/test/uk-2026-rules.test.ts
30	packages/core/test/uk-outflow-rules.stakeout-815.test.ts
30	packages/core/test/uk-2026-rules.stakeout-807.test.ts
29	packages/core/test/uk-2026-outflow.test.ts
29	packages/core/test/ng-2026-counts.stakeout-618.test.ts
28	packages/core/test/uk-match-pool-order.test.ts
28	packages/core/test/ng-2026-partial-cost.stakeout-616.test.ts
27	packages/core/test/uk-match-dust.test.ts
27	packages/core/test/uk-2026-counts.stakeout-842.test.ts
26	packages/core/test/uk-match-sell-order.test.ts
26	packages/core/test/uk-match-reverse-order.test.ts
26	packages/core/test/uk-2026-unpriced.stakeout-850.test.ts
26	packages/core/test/uk-2026-totals.stakeout-830.test.ts
26	packages/core/test/ledger-order.test.ts
25	packages/core/test/uk-outflow-rules.test.ts
25	packages/core/test/uk-match-zero-part.test.ts
24	packages/core/test/uk-2026-rules.stakeout-808.test.ts
24	packages/core/test/uk-2026-rules.stakeout-806.test.ts
24	packages/core/test/uk-2026-outflow-rules.stakeout-814.test.ts
24	packages/core/test/uk-2026-outflow-rules.stakeout-813.test.ts
24	packages/core/test/uk-2026-outflow-rules.stakeout-812.test.ts
24	packages/core/test/uk-2026-outflow-rules.stakeout-810.test.ts
23	packages/core/test/uk-2026-outflow.stakeout-775.test.ts
23	packages/core/test/ng-2026-cost-status.stakeout-613.test.ts
23	packages/core/test/ng-2026-cost-counts.stakeout-617.test.ts
22	packages/core/test/ng-2026-cost-status.test.ts
22	packages/core/test/ng-2026-airdrop-rules.stakeout-585.test.ts
21	packages/core/test/uk-match-unknown-proceeds.test.ts
21	packages/core/test/uk-2026-year-end.test.ts
21	packages/core/test/uk-2026-year-end.stakeout-702.test.ts
21	packages/core/test/ng-2026-airdrop-rules.test.ts
20	packages/core/test/za-2027-rules.stakeout-1081.test.ts
20	packages/core/test/za-2027-pack.test.ts
20	packages/core/test/ng-2026-unpriced-airdrop.stakeout-600.test.ts
20	packages/core/test/ng-2026-gain-usd.stakeout-630.test.ts
19	packages/core/test/za-2027-rules.stakeout-1083.test.ts
19	packages/core/test/za-2027-row-status.test.ts
19	packages/core/test/uk-match-order.stakeout-890.test.ts
  (73 files in total; the full list is in the SonarQube PR analysis; start with these.)
- After each group, run `cd packages/core && pnpm exec vitest run` — all tests must pass. At the end report how many files you changed and the test count before and after (it must be the same).
Do not commit.

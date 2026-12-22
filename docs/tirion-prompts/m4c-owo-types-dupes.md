Owo-ledger, branch stakeout/2026-12-22-vps-core (tests added overnight under packages/core/test/, already partly deduplicated into packages/core/test/helpers/). Two jobs. Same rules as before: only touch test files this branch added (`git diff --name-only main -- packages/core/test`) and packages/core/test/helpers/; keep every it() name, input and expect exactly; never delete, merge, skip or weaken a test; do not commit; do not stop to ask.

1. Make `cd packages/core && pnpm exec tsc --noEmit` pass with 0 errors. Current errors:
test/ng-2026-rules.stakeout-493.test.ts(9,12): error TS18048: 'rule' is possibly 'undefined'.
test/ng-2026-rules.stakeout-493.test.ts(10,12): error TS18048: 'rule' is possibly 'undefined'.
test/ng-2026-rules.stakeout-493.test.ts(11,12): error TS18048: 'rule' is possibly 'undefined'.
test/ng-2026-rules.stakeout-493.test.ts(12,12): error TS18048: 'rule' is possibly 'undefined'.
test/uk-2026-citations.test.ts(14,14): error TS18048: 'r.url' is possibly 'undefined'.
test/uk-2026-rules.stakeout-656.test.ts(10,14): error TS18048: 'r.url' is possibly 'undefined'.
test/uk-2026-sources.stakeout-677.test.ts(9,14): error TS18048: 'r.url' is possibly 'undefined'.
test/uk-2026-sources.test.ts(20,48): error TS18048: 'x.url' is possibly 'undefined'.
test/za-2027-partial-cost.test.ts(32,12): error TS2532: Object is possibly 'undefined'.
test/za-2027-rules.stakeout-1083.test.ts(28,12): error TS2532: Object is possibly 'undefined'.
test/za-2027-rules.stakeout-1083.test.ts(29,12): error TS2532: Object is possibly 'undefined'.
test/za-2027-unpriced.stakeout-1135.test.ts(33,12): error TS2532: Object is possibly 'undefined'.
test/za-2027-unpriced.stakeout-1135.test.ts(37,12): error TS2532: Object is possibly 'undefined'.
Fix with type narrowing (e.g. `if (!x) throw new Error(...)` or `expect(x).toBeDefined()` followed by a guard), never with `any`, `as` casts to silence, `!` non-null assertions or @ts-ignore/@ts-expect-error.

2. Keep removing duplicated setup: SonarQube counts ~1500 duplicated new lines across 73 files (list below, lines and path; some are already done). Target: below 3% duplicated lines on new code. Move repeated wallets/groups, rate tables, legs, transaction builders and repeated arrange blocks into parameterised helpers; files that build the same pack report with slightly different inputs should call one helper with those inputs.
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
19	packages/core/test/uk-match-order.stakeout-886.test.ts
19	packages/core/test/ng-2026-partial-cost.test.ts
19	packages/core/test/ng-2026-gain-usd.test.ts
18	packages/core/test/uk-2026-unpriced.stakeout-851.test.ts
18	packages/core/test/uk-2026-incoming.test.ts
18	packages/core/test/uk-2026-inbound-transfer.test.ts
18	packages/core/test/ng-2026-unpriced-airdrop.test.ts
18	packages/core/test/ng-2026-unknown-cost.test.ts
18	packages/core/test/ng-2026-counts.stakeout-619.test.ts
17	packages/core/test/uk-info-mapping.test.ts
17	packages/core/test/uk-2026-unpriced.stakeout-853.test.ts
17	packages/core/test/ng-2026-unpriced-count.stakeout-622.test.ts
17	packages/core/test/ng-2026-cost-counts.test.ts
16	packages/core/test/uk-match-window.stakeout-953.test.ts
16	packages/core/test/ng-2026-status.test.ts
16	packages/core/test/ng-2026-status.stakeout-567.test.ts
16	packages/core/test/ng-2026-counts.test.ts
15	packages/core/test/uk-disposal-rules.test.ts
15	packages/core/test/uk-2026-sell-side.test.ts
15	packages/core/test/ng-2026-unpriced-count.test.ts
15	packages/core/test/ng-2026-unpriced-airdrop.stakeout-598.test.ts
15	packages/core/test/ng-2026-nil-rules.test.ts
15	packages/core/test/ng-2026-nil-rule.test.ts
14	packages/core/test/swap-origin.test.ts
14	packages/core/test/ng-2026-year-edges.test.ts
14	packages/core/test/ng-2026-rules.stakeout-497.test.ts
14	packages/core/test/ng-2026-rules.stakeout-485.test.ts
13	packages/core/test/za-2027-year-start.test.ts
13	packages/core/test/uk-2026-cost-status.test.ts
13	packages/core/test/ng-2026-year-end.test.ts
13	packages/core/test/ng-2026-partial-cost.stakeout-615.test.ts
12	packages/core/test/uk-2026-status.test.ts
11	packages/core/test/ng-2026-rules.stakeout-513.test.ts

After every batch of ~8 files: `cd packages/core && pnpm exec vitest run` (must stay 642 passed). At the end: `pnpm exec tsc --noEmit` (0 errors), `cd ../.. && pnpm exec biome check --write <files you touched>` then `pnpm exec biome check packages/core/test` (no errors), and report test count, files changed, helpers created.

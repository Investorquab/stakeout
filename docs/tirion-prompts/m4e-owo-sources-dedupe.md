Owo-ledger, branch stakeout/2026-12-22-vps-sources: test files added overnight under packages/sources/test/. SonarQube's gate on the pull request fails on duplicated lines on new code: 3.5% (limit 3%). Remove duplication by moving repeated setup (events, swap/transfer builders, wallets, price checks, repeated arrange blocks) into parameterised helpers in packages/sources/test/helpers/ and importing them.
Rules: only touch test files this branch added (`git diff --name-only main -- packages/sources/test`) and files in packages/sources/test/helpers/. Keep every it() name, input and expect exactly; never delete, merge, skip or weaken a test; no any, no silencing casts, no ! assertions, no @ts-ignore. Do not commit, do not stop to ask.
Files (duplicated lines, path), biggest first; do all of them:
35	packages/sources/test/group-events.test.ts
27	packages/sources/test/rpc-window.test.ts
22	packages/sources/test/trade-check-options.test.ts
22	packages/sources/test/pricing-check.test.ts
21	packages/sources/test/security/history-limit-message.test.ts
21	packages/sources/test/price-check.test.ts
21	packages/sources/test/check-trade-prices.stakeout-559.test.ts
18	packages/sources/test/rpc-paging-boundary.test.ts
17	packages/sources/test/rpc-paging.stakeout-656.test.ts
17	packages/sources/test/rpc-null-blocktime.stakeout-657.test.ts
17	packages/sources/test/pool-candles-limit.test.ts
17	packages/sources/test/coingecko-ohlcv.stakeout-93.test.ts
16	packages/sources/test/rpc-window-boundary.test.ts
15	packages/sources/test/rpc-null-blocktime.test.ts
15	packages/sources/test/group-network.stakeout-150.test.ts
14	packages/sources/test/rpc-window.stakeout-651.test.ts
12	packages/sources/test/tokens-batch.test.ts
12	packages/sources/test/pricing-no-pool.test.ts
12	packages/sources/test/coingecko-optional-params.test.ts
11	packages/sources/test/security/rpc-transaction-method.test.ts
11	packages/sources/test/security/rpc-transaction-encoding.test.ts
11	packages/sources/test/rpc-transaction-params.test.ts
After every ~8 files run `cd packages/sources && pnpm exec vitest run` (must stay 392 passed). At the end: `cd packages/sources && pnpm exec tsc --noEmit` (0 errors), then from the repo root `pnpm exec biome check --write <files you touched>` and `pnpm exec biome check packages/sources/test` (no errors). Report files changed and test count.

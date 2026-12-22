Owo-ledger, branch stakeout/2026-12-22-vps-sources: 207 test files added overnight under packages/sources/test/. Make packages/sources pass its own checks. Only touch test files this branch added (`git diff --name-only main -- packages/sources/test`); keep every it() name, input and expect exactly; never delete, skip or weaken a test; no `any`, no silencing casts, no `!` non-null assertions, no @ts-ignore/@ts-expect-error: narrow types properly (e.g. a guard that throws). Do not commit, do not ask.

1. `cd packages/sources && pnpm exec tsc --noEmit` must give 0 errors. Now:
test/checkTradePrices.test.ts(65,46): error TS2493: Tuple type '[]' of length '0' has no element at index '1'.
test/group-sol-limit.stakeout-144.test.ts(32,52): error TS2493: Tuple type '[]' of length '0' has no element at index '0'.
test/suggest-order.test.ts(39,14): error TS2532: Object is possibly 'undefined'.
test/suggest-order.test.ts(39,58): error TS2532: Object is possibly 'undefined'.
2. From the repo root, `pnpm exec biome check packages/sources/test` must report no errors. Now:
packages/sources/test/check-trade-candidates.test.ts:64:21 lint/correctness/noUnsafeOptionalChaining ━━━━━━━━━━

  × Unsafe usage of optional chaining.
  
    62 │     expect(calls).toHaveLength(1);
    63 │     expect(calls[0]?.[1]).toBe("PoolX");
  > 64 │     expect((calls[0]?.[2] as { token?: string }).token).toBe(BONK);
       │                     ^^
    65 │   });
    66 │ });
  
  i If it short-circuits with 'undefined' the evaluation will throw TypeError here:
  
    62 │     expect(calls).toHaveLength(1);
    63 │     expect(calls[0]?.[1]).toBe("PoolX");
--
check ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━�

  × Some errors were emitted while running checks.
  
3. `cd packages/sources && pnpm exec vitest run` must still pass with the same number of tests as before you started (run it first to note the count).

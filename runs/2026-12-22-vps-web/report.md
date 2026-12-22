# Night 2026-12-22-vps-web

> The crew went through the roll while you slept.
> See who was caught and who is still at large.
> (scripted opening (no model))

Score: 43.8% → 44% (projected: 845 killed + 3 kept of 1928)
Cost: $0.0663. Crashes: 0. Resumes: 0.

## Timeline

- 2026-12-22 11:38:44Z started

## CAUGHT (3)

### lib/budget.ts:14 EqualityOperator

Test: test/budget-window-edge.test.ts

```diff
--- a/lib/budget.ts
+++ b/lib/budget.ts
@@ -12,5 +12,5 @@
   const used = new Map<string, number[]>();
   let all: number[] = [];
-  const fresh = (list: number[], now: number) => list.filter((t) => now - t < opts.windowMs);
+  const fresh = (list: number[], now: number) => list.filter((t) => now - t <= opts.windowMs);
   return {
     take(key, n, now = Date.now()) {
```

```js
// The budget's window is exclusive at its end: a unit taken at t=0 is free again at t=windowMs.
import { describe, expect, it } from "vitest";
import { budget } from "../lib/budget";

describe("wallet budget window edge", () => {
  it("frees a unit exactly when the window has passed, and not one millisecond earlier", () => {
    const W = 1000;
    const b = budget({ perKey: 1, total: 1, windowMs: W });
    expect(b.take("a", 1, 0)).toBe(true);
    expect(b.take("a", 1, W - 1)).toBe(false);
    expect(b.take("a", 1, W)).toBe(true);
  });
});
```

### lib/budget.ts:14 ArithmeticOperator

Test: test/budget-window.test.ts

```diff
--- a/lib/budget.ts
+++ b/lib/budget.ts
@@ -12,5 +12,5 @@
   const used = new Map<string, number[]>();
   let all: number[] = [];
-  const fresh = (list: number[], now: number) => list.filter((t) => now - t < opts.windowMs);
+  const fresh = (list: number[], now: number) => list.filter((t) => now + t < opts.windowMs);
   return {
     take(key, n, now = Date.now()) {
```

```js
// F-2: the window must count elapsed time (now - t), so an old take still counts until it ages out.
import { describe, expect, it } from "vitest";
import { budget } from "../lib/budget";

describe("wallet budget window", () => {
  it("still counts a unit taken 50s ago against perKey within a 60s window", () => {
    const b = budget({ perKey: 1, total: 100, windowMs: 60000 });
    expect(b.take("a", 1, 50000)).toBe(true);
    expect(b.take("a", 1, 100000)).toBe(false);
  });
  it("frees a unit taken at t=0 once the window has passed at now=100000", () => {
    const b = budget({ perKey: 1, total: 1, windowMs: 60000 });
    expect(b.take("a", 1, 0)).toBe(true);
    expect(b.take("a", 1, 100000)).toBe(true);
  });
  it("counts a unit taken 50s ago against the total within a 60s window", () => {
    const b = budget({ perKey: 10, total: 1, windowMs: 60000 });
    expect(b.take("a", 1, 50000)).toBe(true);
    expect(b.take("b", 1, 100000)).toBe(false);
  });
});
```

### lib/budget.ts:37 BlockStatement

Test: test/budget-config.test.ts

```diff
--- a/lib/budget.ts
+++ b/lib/budget.ts
@@ -35,8 +35,5 @@
 }
 
-const num = (v: string | undefined, d: number) => {
-  const n = Number(v);
-  return Number.isInteger(n) && n > 0 ? n : d;
-};
+const num = (v: string | undefined, d: number) => {};
 
 /** The app's budget: by default 16 new wallets per visitor and 300 in total per hour. */
```

```js
// F-2: the wallet budget's limits come from env vars, with safe defaults when they are unset or invalid.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const KEYS = ["OWO_WALLETS_PER_VISITOR", "OWO_WALLETS_PER_HOUR"] as const;
const saved: Record<string, string | undefined> = {};

// lib/budget.ts reads env at import time, so each case loads a fresh copy of the module.
async function loadWalletBudget(env: Partial<Record<(typeof KEYS)[number], string>>) {
  for (const k of KEYS) {
    if (env[k] === undefined) delete process.env[k];
    else process.env[k] = env[k];
  }
  vi.resetModules();
  const mod = await import("../lib/budget");
  return mod.walletBudget;
}

beforeEach(() => {
  for (const k of KEYS) saved[k] = process.env[k];
});

afterEach(() => {
  for (const k of KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
  vi.resetModules();
});

describe("wallet budget configuration", () => {
  it("defaults to 16 new wallets per visitor and 300 in total per hour when unset", async () => {
    const b = await loadWalletBudget({});
    expect(b.take("visitor", 16, 0)).toBe(true);
    expect(b.take("visitor", 1, 0)).toBe(false);

    // 18 visitors at 16 = 288, then 12 more fills the total of 300.
    const other = await loadWalletBudget({});
    for (let i = 0; i < 18; i++) expect(other.take(`v${i}`, 16, 0)).toBe(true);
    expect(other.take("last", 12, 0)).toBe(true);
    expect(other.take("extra", 1, 0)).toBe(false);
  });

  it("uses a valid positive integer override from the env", async () => {
    const b = await loadWalletBudget({ OWO_WALLETS_PER_VISITOR: "5", OWO_WALLETS_PER_HOUR: "7" });
    expect(b.take("visitor", 5, 0)).toBe(true);
    expect(b.take("visitor", 1, 0)).toBe(false);

    expect(b.take("a", 2, 0)).toBe(true);
    expect(b.take("b", 1, 0)).toBe(false);
  });

  it.each(["abc", "0", "-1", "1.5"])("falls back to the default when the env value is %s", async (bad) => {
    const b = await loadWalletBudget({ OWO_WALLETS_PER_VISITOR: bad, OWO_WALLETS_PER_HOUR: bad });
    expect(b.take("visitor", 16, 0)).toBe(true);
    expect(b.take("visitor", 1, 0)).toBe(false);

    const fresh = await loadWalletBudget({ OWO_WALLETS_PER_VISITOR: bad, OWO_WALLETS_PER_HOUR: bad });
    for (let i = 0; i < 18; i++) expect(fresh.take(`v${i}`, 16, 0)).toBe(true);
    expect(fresh.take("last", 12, 0)).toBe(true);
    expect(fresh.take("extra", 1, 0)).toBe(false);
  });
});
```

## AT LARGE (1)

- lib/budget.ts:18 ArrayDeclaration: The test writer created 0 new files.

## HARMLESS (8)

- lib/budget.ts:17 ConditionalExpression: For valid inputs (numeric n, non-negative limits) the mutant is unobservable. Both counters only grow through checked pushes, so mine.length &lt;= perKey and all.length &lt;= total always hold. For n &lt;= 0 the mutant's guard (mine.length + n > perKey, or all.length + n > total) is therefore false, and the loop does nothing, so it returns true just as the original does. The only extra effects are a used.set and a possible prune, which only drop keys whose windows are already empty, so take() returns the same results. The mutant diverges only for negative limits or non-numeric n, which are misconfigurations.
- lib/budget.ts:17 EqualityOperator: For n == 0, the original returns true before touching state. The mutant falls through, but with n = 0 the budget check cannot fail: mine.length and all.length never exceed their limits because pushes only happen within budget, so the guard is false and the loop pushes nothing. The only side effect is used.set(key, []) (plus pruning). A missing key and an empty array both read as [] via `used.get(key) ?? []`, so every later decision is identical. The return value and all observable budget behaviour are unchanged.
- lib/budget.ts:21 CallExpression: Removing used.set(key, mine) on the rejection path only changes whether the pruned array is written back to the map. Every read goes through fresh(), which filters out expired timestamps, so the result of take() is the same either way. The only difference is that expired timestamps stay in the map until the next successful take or the size-based cleanup, and that is not observable through take()'s return value. This assumes fresh() is pure and does not mutate its input.
- lib/budget.ts:29 ConditionalExpression: The pruning loop only deletes map entries whose timestamps are all expired. `fresh([], now)` and `fresh(expiredList, now)` both yield an empty array, and `take` reads a missing key as `used.get(key) ?? []`, so a deleted key behaves identically to a present key with no fresh timestamps. The current key always has a non-empty `mine` at that point, so it is never deleted. `all` is unaffected. Running the prune on every call only changes `used.size` and the amount of memory held, and nothing in the shown code exposes either. The one residual risk is a size or introspection accessor elsewhere in the module that the shown code does not reveal.
- lib/budget.ts:29 ConditionalExpression: The pruning loop only deletes map entries whose timestamps are all expired. A missing key and an expired key both yield an empty list via `fresh(used.get(key) ?? [], now)`, so every `take` result is identical with or without the pruning. The mutant changes only memory retention of stale keys, which the public behaviour cannot reveal.
- lib/budget.ts:29 EqualityOperator: Eviction only deletes keys whose timestamp lists are all expired. A missing key and an all-expired key both yield fresh(...) = [] in take(), so every return value is identical either way. The mutant only changes internal map size and when eviction runs (it stops bounding memory above 5000 keys and runs a scan on small maps). That is not observable through take() and no public test can detect it.
- lib/budget.ts:29 EqualityOperator: The prune only deletes map entries whose timestamps are all expired. Such an entry behaves exactly like a missing key, since `fresh(used.get(key) ?? [], now)` yields `[]` either way. The current key always has fresh timestamps (n > 0 was just pushed), so it is never deleted. Changing `>` to `>=` only shifts when the prune runs, at size 5000 instead of 5001. Return values of `take` are identical, and nothing visible to callers depends on the map's size.
- lib/budget.ts:13 ArrayDeclaration: The sentinel string is filtered out before it can affect anything. Every take call with n > 0 runs `all = fresh(all, now)` before reading `all.length`, and `now - "Stryker was here"` is NaN, so `NaN &lt; windowMs` is false for any windowMs. The sentinel is therefore removed on the first real take, before the total check. Calls with n &lt;= 0 return early without reading `all`. Observable behaviour is identical for all inputs.

## SKIPPED (0)

None.

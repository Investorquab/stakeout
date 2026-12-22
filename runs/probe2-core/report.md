# Night probe2-core

> Tests kept for src/fx.ts ConditionalExpression, listed twice in the report.
> Still uncaught: none. The process did not crash overnight.
> (written by the crew's model)

Score: 61.2% → 61.3% (projected: 669 killed + 2 kept of 1094)
Cost: $0.0301. Crashes: 0. Resumes: 0.

## Timeline

- 2026-12-22 00:05:44Z started
- 2026-12-22 00:07:02Z stopped (limit): reached --max-mutants 3

## CAUGHT (2)

### src/fx.ts:37 ConditionalExpression

Test: test/rate-order.test.ts

```diff
--- a/src/fx.ts
+++ b/src/fx.ts
@@ -35,5 +35,5 @@
   let found: RateRow | undefined;
   for (const row of table.rows) {
-    if (row.date <= date && (!found || row.date > found.date)) found = row;
+    if (row.date <= date && (true)) found = row;
   }
   if (!found) throw new RateGapError(`${table.id} has no rate on or before ${date}`);
```

```js
import { describe, expect, it } from "vitest";
import { rateOn, type RateTable } from "../src/fx";
import { D } from "../src/money";

function tableOf(rows: Array<{ date: string; rate: string }>): RateTable {
  return {
    id: "test-table",
    pair: "NGN per USD",
    source: "test",
    retrieved: "2026-12-13",
    rows: rows.map((r) => ({ date: r.date, rate: D(r.rate) })),
  };
}

describe("rateOn picks the latest row on or before the date, whatever the row order", () => {
  it("returns the latest earlier-dated row when the list is out of date order", () => {
    // Listed newest-first in the middle: the last-listed row (03-06) is not the latest on or before 03-12.
    const table = tableOf([
      { date: "2026-03-10", rate: "1500" },
      { date: "2026-03-06", rate: "1450" },
    ]);
    const used = rateOn(table, "2026-03-12");
    expect(used.date).toBe("2026-03-10");
    expect(used.rate.toString()).toBe("1500");
  });

  it("still chooses the latest when the earlier-dated row is listed last", () => {
    const table = tableOf([
      { date: "2026-03-06", rate: "1450" },
      { date: "2026-03-10", rate: "1500" },
      { date: "2026-03-04", rate: "1400" },
    ]);
    const used = rateOn(table, "2026-03-12");
    expect(used.date).toBe("2026-03-10");
    expect(used.rate.toString()).toBe("1500");
  });
});
```

### src/fx.ts:39 ConditionalExpression

Test: test/rate-gap.test.ts

```diff
--- a/src/fx.ts
+++ b/src/fx.ts
@@ -37,5 +37,5 @@
     if (row.date <= date && (!found || row.date > found.date)) found = row;
   }
-  if (!found) throw new RateGapError(`${table.id} has no rate on or before ${date}`);
+  if (false) throw new RateGapError(`${table.id} has no rate on or before ${date}`);
   const gap = (Date.parse(date) - Date.parse(found.date)) / 86_400_000;
   if (gap > maxGapDays) {
```

```js
import { describe, expect, it } from "vitest";
import { RateGapError, rateOn, type RateTable } from "../src/fx";
import { D } from "../src/money";

// Every row falls after the requested date, so there is no rate on or before it.
const table: RateTable = {
  id: "test-table",
  pair: "NGN per USD",
  source: "test",
  retrieved: "2026-12-13",
  rows: [
    { date: "2026-06-01", rate: D("1400") },
    { date: "2026-06-02", rate: D("1410") },
  ],
};

describe("rateOn with no row on or before the date", () => {
  it("throws a RateGapError, not a TypeError", () => {
    expect(() => rateOn(table, "2026-05-01")).toThrow(RateGapError);
  });
  it("names the table id and the date in the message", () => {
    expect(() => rateOn(table, "2026-05-01")).toThrow("test-table has no rate on or before 2026-05-01");
  });
});
```

## AT LARGE (0)

None.

## HARMLESS (1)

- src/fx.ts:37 EqualityOperator: Within one rate table each row has a distinct business date, so `row.date >= found.date` can only be true when `row.date === found.date`, which needs a second row with the same date as the current pick. Without duplicate dates, `>` and `>=` select the same row, so the mutant cannot change any output. The one caveat is a table containing duplicate dates, which the rate-table format does not produce.

## SKIPPED (0)

None.

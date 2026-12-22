# Night 2026-12-22-core

Score: 61.2% → 63.3% (projected: 669 killed + 23 kept of 1094)
Cost: $0.5435. Crashes: 2. Resumes: 2.

## Timeline

- 2026-12-22 00:11:29Z started
- 2026-12-22 00:24:03Z crashed (last seen 2026-12-22 00:19:45Z), picked up at mutant 101
- 2026-12-22 00:38:14Z crashed (last seen 2026-12-22 00:29:21Z), picked up at mutant 179
- 2026-12-22 00:44:19Z stopped (signal): signal, rerun the same command to carry on

## CAUGHT (23)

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

// Rows deliberately out of ascending date order: rateOn must still pick the latest row
// on or before the requested date, not the last row in the array.
const table: RateTable = {
  id: "test-unsorted",
  pair: "NGN per USD",
  source: "test",
  retrieved: "2026-12-13",
  rows: [
    { date: "2026-01-05", rate: D("1400") },
    { date: "2026-01-02", rate: D("1500") },
  ],
};

describe("rateOn with unsorted rows", () => {
  it("uses the latest row on or before the request, whatever the row order", () => {
    const used = rateOn(table, "2026-01-06");
    expect(used.date).toBe("2026-01-05");
    expect(used.rate.toString()).toBe("1400");
  });
});
```

### src/fx.ts:39 ConditionalExpression

Test: test/fx-no-rate.test.ts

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
import { parseRateCsv, RateGapError, rateOn } from "../src/fx";

const meta = { id: "cbn-nfem-usdngn", pair: "NGN per USD", source: "CBN NFEM", retrieved: "2026-12-13" };

describe("rateOn with no row on or before the date", () => {
  it("throws RateGapError naming the table and date when every row is after the date", () => {
    const table = parseRateCsv(["2026-03-06,1500", "2026-03-09,1510"].join("\n"), meta);
    expect(() => rateOn(table, "2026-03-01")).toThrow(RateGapError);
    expect(() => rateOn(table, "2026-03-01")).toThrow(
      /cbn-nfem-usdngn has no rate on or before 2026-03-01/,
    );
  });

  it("throws RateGapError naming the table and date when the table has no rows", () => {
    const table = parseRateCsv("", meta);
    expect(() => rateOn(table, "2026-03-01")).toThrow(RateGapError);
    expect(() => rateOn(table, "2026-03-01")).toThrow(
      /cbn-nfem-usdngn has no rate on or before 2026-03-01/,
    );
  });
});
```

### src/fx.ts:41 EqualityOperator

Test: test/rates-gap.test.ts

```diff
--- a/src/fx.ts
+++ b/src/fx.ts
@@ -39,5 +39,5 @@
   if (!found) throw new RateGapError(`${table.id} has no rate on or before ${date}`);
   const gap = (Date.parse(date) - Date.parse(found.date)) / 86_400_000;
-  if (gap > maxGapDays) {
+  if (gap >= maxGapDays) {
     throw new RateGapError(`${table.id}: last rate before ${date} is ${found.date}, ${gap} days earlier`);
   }
```

```js
import { describe, expect, it } from "vitest";
import { parseRateCsv, RateGapError, rateOn } from "../src/fx";

const meta = { id: "gap-test", pair: "NGN per USD", source: "test", retrieved: "2026-12-13" };

describe("rateOn gap boundary", () => {
  it("accepts a rate exactly maxGapDays (7) days before the asked date", () => {
    const table = parseRateCsv("2026-03-02,1500", meta);
    const used = rateOn(table, "2026-03-09");
    expect(used.date).toBe("2026-03-02");
    expect(used.rate.toString()).toBe("1500");
  });

  it("refuses a rate 8 days before the asked date", () => {
    const table = parseRateCsv("2026-03-01,1500", meta);
    expect(() => rateOn(table, "2026-03-09")).toThrow(RateGapError);
  });
});
```

### src/fx.ts:42 StringLiteral

Test: test/fx-stale-message.test.ts

```diff
--- a/src/fx.ts
+++ b/src/fx.ts
@@ -40,5 +40,5 @@
   const gap = (Date.parse(date) - Date.parse(found.date)) / 86_400_000;
   if (gap > maxGapDays) {
-    throw new RateGapError(`${table.id}: last rate before ${date} is ${found.date}, ${gap} days earlier`);
+    throw new RateGapError(``);
   }
   return { table: table.id, asked: date, date: found.date, rate: found.rate };
```

```js
import { describe, expect, it } from "vitest";
import { parseRateCsv, RateGapError, rateOn } from "../src/fx";

// Same shape as the stale-table case in ng-2026.test.ts: the last row is 6 Mar 2026, so asking
// for 1 May 2026 is 56 days later, past the default 7-day limit.
const table = parseRateCsv(["date,rate", "2026-03-06,1500"].join("\n"), {
  id: "cbn-nfem-usdngn",
  pair: "NGN per USD",
  source: "CBN NFEM",
  retrieved: "2026-12-13",
});

describe("CBN rate gap message", () => {
  it("refuses a stale table with a message naming the table, dates and gap", () => {
    expect(() => rateOn(table, "2026-05-01")).toThrow(RateGapError);
    expect(() => rateOn(table, "2026-05-01")).toThrow(
      /^cbn-nfem-usdngn: last rate before 2026-05-01 is 2026-03-06, 56 days earlier$/,
    );
  });

  it("names each piece of the stale-table message", () => {
    let message = "";
    try {
      rateOn(table, "2026-05-01");
    } catch (err) {
      message = (err as Error).message;
    }
    expect(message).toMatch(/cbn-nfem-usdngn/);
    expect(message).toContain("2026-05-01");
    expect(message).toContain("2026-03-06");
    expect(message).toMatch(/\b56 days earlier\b/);
  });
});
```

### src/fx.ts:72 ConditionalExpression

Test: test/fx-monthly-gap.test.ts

```diff
--- a/src/fx.ts
+++ b/src/fx.ts
@@ -70,5 +70,5 @@
   const month = `${date.slice(0, 7)}-01`;
   const row = table.rows.find((r) => r.date === month);
-  if (!row) throw new RateGapError(`${table.id} has no rate for the month of ${date}`);
+  if (false) throw new RateGapError(`${table.id} has no rate for the month of ${date}`);
   return { table: table.id, asked: date, date: row.date, rate: row.rate };
 }
```

```js
import { describe, expect, it } from "vitest";
import { monthlyRateOn, RateGapError } from "../src/fx";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";

describe("monthlyRateOn missing month", () => {
  const rates = hmrcUsdMonthly();

  it("refuses a month it does not have with a RateGapError, not a TypeError", () => {
    const attempt = () => monthlyRateOn(rates, "2027-01-02");
    expect(attempt).toThrow(RateGapError);
    expect(attempt).not.toThrow(TypeError);
    expect(attempt).toThrow(`${rates.id} has no rate for the month of 2027-01-02`);
  });
});
```

### src/fx.ts:72 StringLiteral

Test: test/fx-monthly-gap.test.ts

```diff
--- a/src/fx.ts
+++ b/src/fx.ts
@@ -70,5 +70,5 @@
   const month = `${date.slice(0, 7)}-01`;
   const row = table.rows.find((r) => r.date === month);
-  if (!row) throw new RateGapError(`${table.id} has no rate for the month of ${date}`);
+  if (!row) throw new RateGapError(``);
   return { table: table.id, asked: date, date: row.date, rate: row.rate };
 }
```

```js
import { describe, expect, it } from "vitest";
import { monthlyRateOn, RateGapError } from "../src/fx";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";

describe("monthlyRateOn missing month error", () => {
  it("names the table and the requested date when the month has no row", () => {
    const table = hmrcUsdMonthly();
    const date = "2027-01-02";
    let caught: unknown;
    try {
      monthlyRateOn(table, date);
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(RateGapError);
    const message = (caught as Error).message;
    expect(message).toContain(table.id);
    expect(message).toContain(date);
    expect(message).toMatch(new RegExp(`${table.id}.*${date}`));
  });
});
```

### src/fx.ts:89 BlockStatement

Test: test/fx-add-days.test.ts

```diff
--- a/src/fx.ts
+++ b/src/fx.ts
@@ -87,5 +87,3 @@
 
 /** Adds whole days to a YYYY-MM-DD date. */
-export function addDays(date: string, days: number): string {
-  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
-}
+export function addDays(date: string, days: number): string {}
```

```js
import { describe, expect, it } from "vitest";
import { addDays } from "../src/fx";

describe("addDays", () => {
  it("adds one whole day to a YYYY-MM-DD date", () => {
    expect(addDays("2026-04-05", 1)).toBe("2026-04-06");
  });

  it("subtracts days, crossing a month boundary", () => {
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("crosses a year boundary", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("adds zero days unchanged", () => {
    expect(addDays("2026-04-05", 0)).toBe("2026-04-05");
  });
});
```

### src/fx.ts:90 MethodExpression

Test: test/fx-add-days.test.ts

```diff
--- a/src/fx.ts
+++ b/src/fx.ts
@@ -88,4 +88,4 @@
 /** Adds whole days to a YYYY-MM-DD date. */
 export function addDays(date: string, days: number): string {
-  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
+  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString();
 }
```

```js
import { describe, expect, it } from "vitest";
import { addDays } from "../src/fx";

describe("addDays", () => {
  it("returns a YYYY-MM-DD string, not a full ISO timestamp", () => {
    expect(addDays("2026-04-05", 1)).toBe("2026-04-06");
    expect(addDays("2026-03-31", 7)).toBe("2026-04-07");
  });

  it("crosses a month boundary", () => {
    expect(addDays("2026-02-27", 2)).toBe("2026-03-01");
    expect(addDays("2026-03-31", 1)).toBe("2026-04-01");
  });

  it("crosses a year boundary", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("subtracts days, including across a boundary", () => {
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
    expect(addDays("2026-04-06", 0)).toBe("2026-04-06");
  });
});
```

### src/fx.ts:51 MethodExpression

Test: test/parse-rate-csv-trim.test.ts

```diff
--- a/src/fx.ts
+++ b/src/fx.ts
@@ -49,5 +49,5 @@
   const rows: RateRow[] = [];
   for (const line of text.split(/\r?\n/)) {
-    const [date, rate] = line.split(",").map((s) => s.trim());
+    const [date, rate] = line.split(",").map((s) => s);
     if (!date || !rate || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
     rows.push({ date, rate: D(rate) });
```

```js
import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";
import { D } from "../src/money";

const meta = { id: "test-pair", pair: "NGN per USD", source: "test", retrieved: "2026-12-13" };

describe("parseRateCsv whitespace handling", () => {
  it("trims padding around date and rate so padded rows are kept", () => {
    const table = parseRateCsv("2024-01-02 , 1.25 \n2024-01-03,  1.30", meta);

    expect(table.rows.length).toBe(2);
    expect(table.rows[0]?.date).toBe("2024-01-02");
    expect(table.rows[0]?.rate.toString()).toBe(D("1.25").toString());
    expect(table.rows[1]?.date).toBe("2024-01-03");
    expect(table.rows[1]?.rate.toString()).toBe(D("1.30").toString());
  });
});
```

### src/fx.ts:52 ConditionalExpression

Test: test/parse-rate-csv-malformed.test.ts

```diff
--- a/src/fx.ts
+++ b/src/fx.ts
@@ -50,5 +50,5 @@
   for (const line of text.split(/\r?\n/)) {
     const [date, rate] = line.split(",").map((s) => s.trim());
-    if (!date || !rate || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
+    if (false || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
     rows.push({ date, rate: D(rate) });
   }
```

```js
import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";

const meta = {
  id: "test-table",
  pair: "NGN per USD",
  source: "test",
  retrieved: "2026-12-22",
};

describe("parseRateCsv malformed rows", () => {
  it("skips a row missing its rate and keeps the valid row", () => {
    const text = "2024-01-02,1400.5\n2024-01-03,";
    let table: ReturnType<typeof parseRateCsv> | undefined;
    expect(() => {
      table = parseRateCsv(text, meta);
    }).not.toThrow();
    expect(table?.rows.map((r) => r.date)).toEqual(["2024-01-02"]);
    expect(table?.rows[0]?.rate.toString()).toBe("1400.5");
  });
});
```

### src/fx.ts:52 LogicalOperator

Test: test/parse-rate-csv-incomplete-lines.test.ts

```diff
--- a/src/fx.ts
+++ b/src/fx.ts
@@ -50,5 +50,5 @@
   for (const line of text.split(/\r?\n/)) {
     const [date, rate] = line.split(",").map((s) => s.trim());
-    if (!date || !rate || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
+    if (!date && !rate || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
     rows.push({ date, rate: D(rate) });
   }
```

```js
import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";

const meta = {
  id: "test-table",
  pair: "NGN per USD",
  source: "test",
  retrieved: "2026-12-13",
};

describe("parseRateCsv incomplete lines", () => {
  it("drops well-formed date lines that have no rate", () => {
    const text = ["2024-01-02,1500.25", "2024-01-02,", "2024-01-03", "2024-01-04,1501.5"].join("\n");

    const table = parseRateCsv(text, meta);

    expect(table.rows.map((r) => [r.date, r.rate.toString()])).toEqual([
      ["2024-01-02", "1500.25"],
      ["2024-01-04", "1501.5"],
    ]);
  });
});
```

### src/fx.ts:52 Regex

Test: test/fx-date-prefix.test.ts

```diff
--- a/src/fx.ts
+++ b/src/fx.ts
@@ -50,5 +50,5 @@
   for (const line of text.split(/\r?\n/)) {
     const [date, rate] = line.split(",").map((s) => s.trim());
-    if (!date || !rate || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
+    if (!date || !rate || !/\d{4}-\d{2}-\d{2}$/.test(date)) continue;
     rows.push({ date, rate: D(rate) });
   }
```

```js
import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";

const meta = {
  id: "test-table",
  pair: "NGN per USD",
  source: "test",
  retrieved: "2026-12-13",
};

describe("parseRateCsv date validation", () => {
  it("skips a row whose date has a prefix before a valid date", () => {
    const table = parseRateCsv("x2024-01-02,1.10\n2024-01-03,1.11", meta);
    expect(table.rows.map((r) => r.date)).toEqual(["2024-01-03"]);
    expect(table.rows[0]?.rate.toString()).toBe("1.11");
  });

  it("skips a row whose date has a suffix after a valid date", () => {
    const table = parseRateCsv("2024-01-02x,1.10\n2024-01-03,1.11", meta);
    expect(table.rows.map((r) => r.date)).toEqual(["2024-01-03"]);
  });
});
```

### src/fx.ts:52 Regex

Test: test/fx-date-format.test.ts

```diff
--- a/src/fx.ts
+++ b/src/fx.ts
@@ -50,5 +50,5 @@
   for (const line of text.split(/\r?\n/)) {
     const [date, rate] = line.split(",").map((s) => s.trim());
-    if (!date || !rate || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
+    if (!date || !rate || !/^\d{4}-\d{2}-\d{2}/.test(date)) continue;
     rows.push({ date, rate: D(rate) });
   }
```

```js
import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";

const meta = { id: "test-table", pair: "NGN per USD", source: "test", retrieved: "2024-01-05" };

describe("parseRateCsv date validation", () => {
  it("skips rows whose date has trailing garbage and keeps the valid row", () => {
    const text = [
      "2024-01-01x,1.1",
      "2024-01-011,1.2",
      "2024-01-01T00:00,1.3",
      "2024-01-02,1.5",
    ].join("\n");
    const table = parseRateCsv(text, meta);
    expect(table.rows.map((r) => ({ date: r.date, rate: r.rate.toString() }))).toEqual([
      { date: "2024-01-02", rate: "1.5" },
    ]);
  });
});
```

### src/fx.ts:55 MethodExpression

Test: test/fx-row-order.test.ts

```diff
--- a/src/fx.ts
+++ b/src/fx.ts
@@ -53,5 +53,5 @@
     rows.push({ date, rate: D(rate) });
   }
-  rows.sort((a, b) => (a.date < b.date ? -1 : 1));
+  rows;
   return { ...meta, rows };
 }
```

```js
import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";

const meta = {
  id: "test-table",
  pair: "NGN per USD",
  source: "test source",
  retrieved: "2026-01-01",
};

describe("parseRateCsv row order", () => {
  it("returns rows sorted ascending by date when the CSV is out of order", () => {
    const csv = ["date,rate", "2024-03-01,1500", "2024-01-15,1450", "2024-02-10,1480", "2024-01-02,1440"].join("\n");
    const table = parseRateCsv(csv, meta);
    expect(table.rows.map((r) => r.date)).toEqual(["2024-01-02", "2024-01-15", "2024-02-10", "2024-03-01"]);
  });

  it("keeps each rate with its own date when sorting", () => {
    const csv = "2024-03-01,1500\n2024-01-15,1450\n2024-02-10,1480";
    const table = parseRateCsv(csv, meta);
    const byDate = Object.fromEntries(table.rows.map((r) => [r.date, r.rate.toString()]));
    expect(byDate["2024-01-15"]).toBe("1450");
    expect(byDate["2024-02-10"]).toBe("1480");
    expect(byDate["2024-03-01"]).toBe("1500");
  });

  it("spreads the meta fields into the result", () => {
    const table = parseRateCsv("2024-01-15,1450\n2024-01-02,1440", meta);
    expect(table.id).toBe(meta.id);
    expect(table.pair).toBe(meta.pair);
    expect(table.source).toBe(meta.source);
    expect(table.retrieved).toBe(meta.retrieved);
  });
});
```

### src/fx.ts:55 ArrowFunction

Test: test/parse-rate-csv.test.ts

```diff
--- a/src/fx.ts
+++ b/src/fx.ts
@@ -53,5 +53,5 @@
     rows.push({ date, rate: D(rate) });
   }
-  rows.sort((a, b) => (a.date < b.date ? -1 : 1));
+  rows.sort(() => undefined);
   return { ...meta, rows };
 }
```

```js
import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";

const meta = {
  id: "test-table",
  pair: "NGN per USD",
  source: "unit test",
  retrieved: "2026-12-13",
};

describe("parseRateCsv ordering", () => {
  it("sorts rows ascending by date when the CSV is out of order", () => {
    const text = ["2024-03-02,1410.75", "2024-01-15,1390.25", "2024-02-10,1400.5"].join("\n");
    const table = parseRateCsv(text, meta);
    expect(table.rows.map((r) => r.date)).toEqual(["2024-01-15", "2024-02-10", "2024-03-02"]);
    expect(table.rows.map((r) => r.rate.toString())).toEqual(["1390.25", "1400.5", "1410.75"]);
  });

  it("preserves the meta fields alongside the sorted rows", () => {
    const text = ["2024-03-02,1410.75", "2024-01-15,1390.25"].join("\n");
    const table = parseRateCsv(text, meta);
    expect(table.id).toBe(meta.id);
    expect(table.pair).toBe(meta.pair);
    expect(table.source).toBe(meta.source);
    expect(table.retrieved).toBe(meta.retrieved);
    expect(table.rows.length).toBe(2);
  });
});
```

### src/fx.ts:55 ConditionalExpression

Test: test/fx-sort.test.ts

```diff
--- a/src/fx.ts
+++ b/src/fx.ts
@@ -53,5 +53,5 @@
     rows.push({ date, rate: D(rate) });
   }
-  rows.sort((a, b) => (a.date < b.date ? -1 : 1));
+  rows.sort((a, b) => (false ? -1 : 1));
   return { ...meta, rows };
 }
```

```js
import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";

const meta = {
  id: "test-table",
  pair: "NGN per USD",
  source: "test",
  retrieved: "2026-12-13",
};

describe("parseRateCsv row order", () => {
  it("sorts shuffled CSV lines ascending by date and keeps each rate with its date", () => {
    const text = [
      "2024-03-01,1500.25",
      "2024-01-15,1450.10",
      "2024-02-10,1475.75",
    ].join("\n");

    const table = parseRateCsv(text, meta);

    expect(table.rows.map((r) => r.date)).toEqual(["2024-01-15", "2024-02-10", "2024-03-01"]);
    expect(table.rows.map((r) => r.rate.toString())).toEqual(["1450.1", "1475.75", "1500.25"]);
  });
});
```

### src/ledger.ts:173 MethodExpression

Test: test/opening-order.test.ts

```diff
--- a/src/ledger.ts
+++ b/src/ledger.ts
@@ -171,7 +171,5 @@
   };
 
-  const opening = (input.opening ?? [])
-    .filter((l) => group.has(l.wallet))
-    .sort((a, b) => a.acquiredAt - b.acquiredAt);
+  const opening = (input.opening ?? []).filter(l => group.has(l.wallet));
   opening.forEach((l, i) => {
     book.add({
```

```js
import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import type { GroupWallet } from "../src/types";
import { BONK, leg, MAIN, opening, swap, t, USDC } from "./build";

const signed = (address: string): GroupWallet => ({ address, label: address, proof: "signed" });

describe("opening lots are ordered by acquisition time", () => {
  // Two opening BONK lots for one wallet, listed newest first.
  // Old: 10 BONK bought 2025-06-01 for $100. New: 10 BONK bought 2025-09-01 for $200.
  const newer = { ...opening(MAIN, BONK, "10", "200"), acquiredAt: t("2025-09-01T00:00:00Z") };
  const older = { ...opening(MAIN, BONK, "10", "100"), acquiredAt: t("2025-06-01T00:00:00Z") };
  const sell = swap(MAIN, "2026-01-01T10:00:00Z", leg(BONK, "5", "250"), leg(USDC, "250", "250"));

  it("consumes the oldest opening lot first even when it is listed last", () => {
    const r = readLedger({ wallets: [signed(MAIN)], events: [sell], opening: [newer, older] });

    // FIFO: the 5 sold come from the older lot at $10 each, so cost $50 and gain $200.
    const sale = r.disposals[0];
    expect(sale?.costUsd.toString()).toBe("50");
    expect(sale?.gainUsd?.toString()).toBe("200");
    expect(sale?.slices).toHaveLength(1);
    expect(sale?.slices[0]?.lotId).toBe("opening:0");
    expect(sale?.slices[0]?.acquiredAt).toBe(t("2025-06-01T00:00:00Z"));
    expect(sale?.slices[0]?.qty.toString()).toBe("5");
  });

  it("lists the remaining lots in acquisition order, oldest as opening:0", () => {
    const r = readLedger({ wallets: [signed(MAIN)], events: [sell], opening: [newer, older] });

    const bonk = r.lotsLeft.filter((l) => l.mint === BONK);
    expect(bonk.map((l) => l.id)).toEqual(["opening:0", "opening:1"]);
    expect(bonk.map((l) => l.acquiredAt)).toEqual([t("2025-06-01T00:00:00Z"), t("2025-09-01T00:00:00Z")]);
    expect(bonk.map((l) => l.qty.toString())).toEqual(["5", "10"]);
    expect(bonk.map((l) => l.costUsd?.toString())).toEqual(["50", "200"]);
  });
});
```

### src/ledger.ts:173 MethodExpression

Test: test/opening-scope.test.ts

```diff
--- a/src/ledger.ts
+++ b/src/ledger.ts
@@ -171,6 +171,5 @@
   };
 
-  const opening = (input.opening ?? [])
-    .filter((l) => group.has(l.wallet))
+  const opening = input.opening ?? []
     .sort((a, b) => a.acquiredAt - b.acquiredAt);
   opening.forEach((l, i) => {
```

```js
import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import type { GroupWallet } from "../src/types";
import { BONK, BOT, leg, MAIN, opening, swap, USDC } from "./build";

describe("opening lots from outside the group", () => {
  const wallets: GroupWallet[] = [
    { address: MAIN, label: "Main", proof: "signed" },
    { address: BOT, label: "Bot", proof: "unproven" },
  ];

  it("does not let an outside wallet's opening lot pay for a group sale", () => {
    // The unproven BOT holds an opening lot of 10 BONK at $100. MAIN sells 10 BONK with no
    // purchase of its own on record, so the cost must stay unknown.
    const r = readLedger({
      wallets,
      events: [swap(MAIN, "2026-02-01T10:00:00Z", leg(BONK, "10", "100"), leg(USDC, "100", "100"))],
      opening: [opening(BOT, BONK, "10", "100")],
    });
    const sale = r.disposals.find((d) => d.mint === BONK);
    expect(sale?.costStatus).toBe("unknown");
    expect(sale?.costUsd.toString()).toBe("0");
    expect(sale?.unknownQty.toString()).toBe("10");
    expect(sale?.noRecordQty.toString()).toBe("10");
    expect(sale?.slices.map((s) => s.wallet)).toEqual([null]);
    expect(sale?.slices.every((s) => s.wallet !== BOT && s.origin === "none")).toBe(true);
    expect(r.lotsLeft.some((l) => l.wallet === BOT || l.mint === BONK)).toBe(false);
  });
});
```

### src/ledger.ts:175 ArithmeticOperator

Test: test/opening-order.test.ts

```diff
--- a/src/ledger.ts
+++ b/src/ledger.ts
@@ -173,5 +173,5 @@
   const opening = (input.opening ?? [])
     .filter((l) => group.has(l.wallet))
-    .sort((a, b) => a.acquiredAt - b.acquiredAt);
+    .sort((a, b) => a.acquiredAt + b.acquiredAt);
   opening.forEach((l, i) => {
     book.add({
```

```js
import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { D } from "../src/money";
import type { GroupWallet, OpeningLot } from "../src/types";
import { BONK, BOT, leg, MAIN, swap, t, USDC } from "./build";

const signed = (address: string): GroupWallet => ({ address, label: address, proof: "signed" });

const lot = (wallet: string, acquiredAt: string, qty: string, costUsd: string): OpeningLot => ({
  wallet,
  mint: BONK,
  symbol: "BONK",
  qty: D(qty),
  costUsd: D(costUsd),
  acquiredAt: t(acquiredAt),
});

describe("opening lots are ordered oldest first", () => {
  it("draws the first sale from the oldest opening lot when the input is newest first", () => {
    // Two BONK lots in one wallet, given newest first. The oldest costs $50, the newest $200.
    const newer = lot(MAIN, "2025-09-01T00:00:00Z", "10", "200");
    const older = lot(MAIN, "2025-01-01T00:00:00Z", "10", "50");
    const r = readLedger({
      wallets: [signed(MAIN)],
      events: [swap(MAIN, "2026-01-10T00:00:00Z", leg(BONK, "10", "300"), leg(USDC, "300", "300"))],
      opening: [newer, older],
    });

    const sale = r.disposals.find((d) => d.mint === BONK);
    expect(sale?.slices).toHaveLength(1);
    expect(sale?.slices[0]?.lotId).toBe("opening:0");
    expect(sale?.slices[0]?.acquiredAt).toBe(t("2025-01-01T00:00:00Z"));
    expect(sale?.costUsd.toString()).toBe("50");
    expect(sale?.gainUsd?.toString()).toBe("250");

    // The newer lot is what is left, still at its own $200 cost.
    const left = r.lotsLeft.find((l) => l.mint === BONK);
    expect(left?.id).toBe("opening:1");
    expect(left?.acquiredAt).toBe(t("2025-09-01T00:00:00Z"));
    expect(left?.costUsd?.toString()).toBe("200");
  });

  it("orders opening lots across two wallets of the same person by acquisition time", () => {
    // The bot wallet holds the older lot, the main wallet the newer one; both are listed newest first.
    const newer = lot(MAIN, "2025-09-01T00:00:00Z", "10", "200");
    const older = lot(BOT, "2025-01-01T00:00:00Z", "10", "50");
    const r = readLedger({
      wallets: [signed(MAIN), signed(BOT)],
      events: [swap(MAIN, "2026-01-10T00:00:00Z", leg(BONK, "10", "300"), leg(USDC, "300", "300"))],
      opening: [newer, older],
    });

    const sale = r.disposals.find((d) => d.mint === BONK);
    expect(sale?.slices[0]?.wallet).toBe(BOT);
    expect(sale?.slices[0]?.lotId).toBe("opening:0");
    expect(sale?.costUsd.toString()).toBe("50");
    expect(sale?.gainUsd?.toString()).toBe("250");
  });
});
```

### src/ledger.ts:175 ArrowFunction

Test: test/fifo-opening-order.test.ts

```diff
--- a/src/ledger.ts
+++ b/src/ledger.ts
@@ -173,5 +173,5 @@
   const opening = (input.opening ?? [])
     .filter((l) => group.has(l.wallet))
-    .sort((a, b) => a.acquiredAt - b.acquiredAt);
+    .sort(() => undefined);
   opening.forEach((l, i) => {
     book.add({
```

```js
import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import type { GroupWallet } from "../src/types";
import { BONK, leg, MAIN, opening, swap, t, USDC } from "./build";

const wallets: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];

describe("opening lots are consumed oldest-first, whatever the input order", () => {
  it("takes the slice from the older opening lot even when the newer one is listed first", () => {
    const older = t("2026-01-10T00:00:00Z");
    const newer = t("2026-02-10T00:00:00Z");
    // Older lot: 10 BONK for $100 ($10 each). Newer lot: 10 BONK for $300 ($30 each).
    // The newer lot is listed first in the input.
    const r = readLedger({
      wallets,
      opening: [
        { ...opening(MAIN, BONK, "10", "300"), acquiredAt: newer },
        { ...opening(MAIN, BONK, "10", "100"), acquiredAt: older },
      ],
      events: [swap(MAIN, "2026-04-01T10:00:00Z", leg(BONK, "4", "120"), leg(USDC, "120", "120"))],
    });

    const sale = r.disposals.find((d) => d.mint === BONK);
    // Sold 4 from the older lot at $10 each: cost $40, not the newer lot's $120.
    expect(sale?.costUsd.toString()).toBe("40");
    expect(sale?.gainUsd?.toString()).toBe("80");
    expect(sale?.slices).toHaveLength(1);
    expect(sale?.slices[0]?.acquiredAt).toBe(older);
    expect(sale?.slices[0]?.qty.toString()).toBe("4");

    // The older lot keeps 6 at $60; the newer lot is untouched at 10 for $300.
    const left = r.lotsLeft.filter((l) => l.mint === BONK);
    expect(left).toHaveLength(2);
    const leftOlder = left.find((l) => l.acquiredAt === older);
    const leftNewer = left.find((l) => l.acquiredAt === newer);
    expect(leftOlder?.qty.toString()).toBe("6");
    expect(leftOlder?.costUsd?.toString()).toBe("60");
    expect(leftNewer?.qty.toString()).toBe("10");
    expect(leftNewer?.costUsd?.toString()).toBe("300");
  });
});
```

### src/ledger.ts:178 StringLiteral

Test: test/opening-lots.test.ts

```diff
--- a/src/ledger.ts
+++ b/src/ledger.ts
@@ -176,5 +176,5 @@
   opening.forEach((l, i) => {
     book.add({
-      id: `opening:${i}`,
+      id: ``,
       mint: l.mint,
       symbol: l.symbol,
```

```js
import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { BONK, leg, MAIN, opening, swap, USDC } from "./build";

describe("opening lots keep distinct ids", () => {
  it("gives each opening lot its own id and lets a sale draw on both", () => {
    // Two opening lots of BONK: 10 for $10, then 5 for $20 (acquired later).
    const lots = [
      { ...opening(MAIN, BONK, "10", "10"), acquiredAt: 1 },
      { ...opening(MAIN, BONK, "5", "20"), acquiredAt: 2 },
    ];
    // Sell 12 BONK: FIFO takes all 10 of the first lot and 2 of the second.
    const r = readLedger({
      wallets: [{ address: MAIN, label: "Main", proof: "signed" }],
      events: [swap(MAIN, "2026-03-01T10:00:00Z", leg(BONK, "12", "120"), leg(USDC, "120", "120"))],
      opening: lots,
    });

    const sale = r.disposals.find((d) => d.mint === BONK);
    expect(sale?.slices.map((s) => s.lotId)).toEqual(["opening:0", "opening:1"]);
    expect(sale?.slices.map((s) => s.qty.toString())).toEqual(["10", "2"]);
    // Cost: 10 from the first lot, plus 2 of 5 units at $20 from the second, so $18.
    expect(sale?.costUsd.toString()).toBe("18");

    // The second lot keeps its own id with the 3 units left at $12.
    const left = r.lotsLeft.filter((l) => l.mint === BONK);
    expect(left.map((l) => l.id)).toEqual(["opening:1"]);
    expect(left[0]?.qty.toString()).toBe("3");
    expect(left[0]?.costUsd?.toString()).toBe("12");
  });
});
```

### src/ledger.ts:185 StringLiteral

Test: test/opening-lot.test.ts

```diff
--- a/src/ledger.ts
+++ b/src/ledger.ts
@@ -183,5 +183,5 @@
       acquiredAt: l.acquiredAt,
       wallet: l.wallet,
-      origin: "opening",
+      origin: "",
       eventId: null,
     });
```

```js
import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { BONK, MAIN, opening, t, USDC } from "./build";

describe("opening balance lots", () => {
  it("records a full opening lot with origin 'opening' and id opening:0", () => {
    const r = readLedger({
      wallets: [{ address: MAIN, label: "Main", proof: "signed" }],
      events: [],
      opening: [opening(MAIN, USDC, "100", "100")],
    });
    expect(r.lotsLeft).toHaveLength(1);
    const lot = r.lotsLeft[0];
    expect(lot?.id).toBe("opening:0");
    expect(lot?.origin).toBe("opening");
    expect(lot?.mint).toBe(USDC);
    expect(lot?.symbol).toBe("USDC");
    expect(lot?.qty.toString()).toBe("100");
    expect(lot?.costUsd?.toString()).toBe("100");
    expect(lot?.acquiredAt).toBe(t("2025-06-01T00:00:00Z"));
    expect(lot?.wallet).toBe(MAIN);
    expect(lot?.eventId).toBeNull();
  });

  it("gives the opening lot origin 'opening' when a sale draws on it", () => {
    const r = readLedger({
      wallets: [{ address: MAIN, label: "Main", proof: "signed" }],
      events: [],
      opening: [opening(MAIN, BONK, "10", "50")],
    });
    expect(r.lotsLeft[0]?.origin).toBe("opening");
    expect(r.lotsLeft[0]?.id).toBe("opening:0");
  });
});
```

### src/ledger.ts:190 MethodExpression

Test: test/ledger-order.test.ts

```diff
--- a/src/ledger.ts
+++ b/src/ledger.ts
@@ -188,5 +188,5 @@
   });
 
-  const events = input.events.filter((e) => group.has(e.wallet)).sort(byTimeThenId);
+  const events = input.events.filter(e => group.has(e.wallet));
   const moveTransfers: TransferEvent[] = [];
 
```

```js
import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import type { ChainEvent } from "../src/types";
import { BONK, leg, MAIN, STRANGER, swap, t, USDC } from "./build";

const signed = [{ address: MAIN, label: "Main", proof: "signed" as const }];

// Two buys of 10 BONK ($10 and $30), a sale of 10 for $50, then 5 sent out for nothing.
const buyOld = swap(MAIN, "2026-01-10T00:00:00Z", leg(USDC, "10", "10"), leg(BONK, "10", "10"));
const buyNew = swap(MAIN, "2026-03-10T00:00:00Z", leg(USDC, "30", "30"), leg(BONK, "10", "30"));
const sale = swap(MAIN, "2026-04-10T00:00:00Z", leg(BONK, "10", "50"), leg(USDC, "50", "50"));
const sendOut: ChainEvent = {
  kind: "transfer",
  id: "out-1:out",
  sig: "out-1",
  wallet: MAIN,
  time: t("2026-05-01T00:00:00Z"),
  direction: "out",
  counterparty: STRANGER,
  leg: leg(BONK, "5", "0"),
};

const sortedEvents: ChainEvent[] = [buyOld, buyNew, sale, sendOut];
const shuffledEvents: ChainEvent[] = [sale, sendOut, buyNew, buyOld];

describe("event order does not change FIFO", () => {
  it("takes the oldest lot first when events are listed out of time order", () => {
    const r = readLedger({ wallets: signed, events: shuffledEvents });
    const disposal = r.disposals.find((d) => d.mint === BONK);
    expect(disposal?.costUsd.toString()).toBe("10");
    expect(disposal?.costStatus).toBe("known");
    expect(disposal?.gainUsd?.toString()).toBe("40");
    expect(disposal?.slices.map((s) => s.acquiredAt)).toEqual([t("2026-01-10T00:00:00Z")]);

    const outflow = r.outflows.find((o) => o.mint === BONK);
    expect(outflow?.slices.map((s) => s.costUsd?.toString())).toEqual(["15"]);
    expect(outflow?.slices.map((s) => s.acquiredAt)).toEqual([t("2026-03-10T00:00:00Z")]);

    const left = r.lotsLeft.find((l) => l.mint === BONK);
    expect(left?.qty.toString()).toBe("5");
    expect(left?.costUsd?.toString()).toBe("15");
  });

  it("reports the same disposals, outflows and lots left as the same events in sorted order", () => {
    const shuffled = readLedger({ wallets: signed, events: shuffledEvents });
    const sorted = readLedger({ wallets: signed, events: sortedEvents });
    expect(JSON.stringify(shuffled.disposals)).toBe(JSON.stringify(sorted.disposals));
    expect(JSON.stringify(shuffled.outflows)).toBe(JSON.stringify(sorted.outflows));
    expect(JSON.stringify(shuffled.lotsLeft)).toBe(JSON.stringify(sorted.lotsLeft));
  });
});

describe("equal timestamps fall back to the event id", () => {
  const at = "2026-02-01T00:00:00Z";

  it("orders a buy and a sale at the same second by id, so the buy comes first", () => {
    // Same second; "a-buy" sorts before "b-sell", so the buy is applied first even though
    // the sale is listed first.
    const buy = { ...swap(MAIN, at, leg(USDC, "10", "10"), leg(BONK, "10", "10")), id: "a-buy", sig: "a-buy" };
    const sell = { ...swap(MAIN, at, leg(BONK, "10", "25"), leg(USDC, "25", "25")), id: "b-sell", sig: "b-sell" };
    const r = readLedger({ wallets: signed, events: [sell, buy] });
    const disposal = r.disposals.find((d) => d.eventId === "b-sell");
    expect(disposal?.costStatus).toBe("known");
    expect(disposal?.costUsd.toString()).toBe("10");
    expect(disposal?.gainUsd?.toString()).toBe("15");
  });

  it("applies the sale first when its id sorts before the buy at the same second", () => {
    // Reversed ids: "a-sell" < "b-buy", so the sale comes first and finds no lot.
    const buy = { ...swap(MAIN, at, leg(USDC, "10", "10"), leg(BONK, "10", "10")), id: "b-buy", sig: "b-buy" };
    const sell = { ...swap(MAIN, at, leg(BONK, "10", "25"), leg(USDC, "25", "25")), id: "a-sell", sig: "a-sell" };
    const r = readLedger({ wallets: signed, events: [buy, sell] });
    const disposal = r.disposals.find((d) => d.eventId === "a-sell");
    expect(disposal?.costStatus).toBe("unknown");
    expect(disposal?.unknownQty.toString()).toBe("10");
  });
});
```

## AT LARGE (3)

- src/ledger.ts:148 StringLiteral: The test writer created 0 new files.
- src/ledger.ts:150 MethodExpression: The test writer created 0 new files.
- src/ledger.ts:150 ConditionalExpression: The test writer created 0 new files.

## HARMLESS (4)

- src/fx.ts:84 OptionalChaining: The `?.` only matters when `parts.find` returns undefined, i.e. when no part has the requested type. `get` is only called with "year", "month" and "day", and the `Intl.DateTimeFormat` options (en-CA, numeric year, 2-digit month and day) always produce all three part types for any valid timeZone. An invalid timeZone throws in the constructor before `find` runs. So the removed optional chain can never be reached, and the mutant behaves identically.
- src/ledger.ts:169 ArrayDeclaration: `reading.moves` is unconditionally overwritten by `reading.moves = pairMoves(moveTransfers)` before `readLedger` returns, so the initial `[]` literal is never observable. The only way the mutated value could matter is if `applySwap` or another step read `reading.moves` during the loop, and nothing in the shown code does that. The mutant is therefore equivalent.
- src/ledger.ts:170 ArrayDeclaration: The mutated line is the initial value of `reading.lotsLeft`, but `readLedger` unconditionally reassigns it (`reading.lotsLeft = book.remaining()`) before returning, and nothing reads `reading` in between. No code path can observe the initial array, so the change cannot alter any output.
- src/ledger.ts:173 ArrayDeclaration: The mutant only changes the fallback when input.opening is null or undefined. The fallback string has no wallet property, so l.wallet is undefined and group.has(undefined) is false, assuming provenWallets never returns undefined. The filter then drops it, and the sort and forEach do nothing, so no observable behaviour changes.

## SKIPPED (2)

- src/fx.ts:37 EqualityOperator: The mutant only changes behaviour when two rows share the same date, where the original keeps the first row and the mutant keeps the last. Published CBN rate tables have one rate per business day, so this input shouldn't occur, and the tie-break is unspecified. A test pinning it would protect an arbitrary choice rather than a real requirement.
- src/fx.ts:55 EqualityOperator: The mutant only changes the relative order of rows with identical dates. The original comparator is already inconsistent on ties (it returns 1 for both orderings), so the tie order is undefined rather than a contract. Duplicate dates in a rate table are presumably invalid input, and a test would only pin unspecified behaviour.

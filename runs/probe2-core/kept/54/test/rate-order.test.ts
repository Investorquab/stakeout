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

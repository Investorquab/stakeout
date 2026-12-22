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

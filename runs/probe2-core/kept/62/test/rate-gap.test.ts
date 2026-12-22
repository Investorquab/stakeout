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

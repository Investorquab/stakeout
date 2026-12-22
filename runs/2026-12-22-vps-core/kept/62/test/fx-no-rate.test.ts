import { describe, expect, it } from "vitest";
import { parseRateCsv, RateGapError, rateOn } from "../src/fx";

// Every row is published after the requested date, so no row is on or before it.
const table = parseRateCsv(["date,rate", "2026-02-02,1500", "2026-03-02,1510"].join("\n"), {
  id: "test-table",
  pair: "NGN per USD",
  source: "test",
  retrieved: "2026-12-13",
});

describe("rateOn with no row on or before the date", () => {
  it("throws a RateGapError that names the table and the date", () => {
    let caught: unknown;
    try {
      rateOn(table, "2026-01-15");
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(RateGapError);
    expect((caught as Error).message).toBe("test-table has no rate on or before 2026-01-15");
  });
});

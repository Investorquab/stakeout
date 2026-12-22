import { describe, expect, it } from "vitest";
import { RateGapError, rateOn, type RateTable } from "../src/fx";
import { D } from "../src/money";

const table = (date: string): RateTable => ({
  id: "gap-test",
  pair: "NGN per USD",
  source: "test",
  retrieved: "2026-12-13",
  rows: [{ date, rate: D("1500") }],
});

describe("rateOn gap limit", () => {
  it("accepts a rate exactly maxGapDays (7) days before the query", () => {
    const used = rateOn(table("2026-03-02"), "2026-03-09");
    expect(used.date).toBe("2026-03-02");
    expect(used.rate.toString()).toBe("1500");
  });

  it("refuses a rate one day beyond maxGapDays (8 days before the query)", () => {
    expect(() => rateOn(table("2026-03-01"), "2026-03-09")).toThrow(RateGapError);
  });
});

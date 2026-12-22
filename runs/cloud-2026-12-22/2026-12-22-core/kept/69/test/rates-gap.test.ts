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

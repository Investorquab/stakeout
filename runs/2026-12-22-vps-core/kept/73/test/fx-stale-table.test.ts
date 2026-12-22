import { describe, expect, it } from "vitest";
import { parseRateCsv, RateGapError, rateOn } from "../src/fx";

describe("rateOn stale table error", () => {
  it("names the table, the asked date, the found date and the gap in days", () => {
    const table = parseRateCsv(["date,rate", "2026-02-01,1400"].join("\n"), {
      id: "cbn-test-usdngn",
      pair: "NGN per USD",
      source: "test",
      retrieved: "2026-03-11",
    });
    // 1 Feb to 10 Mar 2026 is 37 days, more than the default 7-day limit.
    expect(() => rateOn(table, "2026-03-10")).toThrow(RateGapError);
    expect(() => rateOn(table, "2026-03-10")).toThrow(
      /cbn-test-usdngn: last rate before 2026-03-10 is 2026-02-01, 37 days earlier/,
    );
  });
});

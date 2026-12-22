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

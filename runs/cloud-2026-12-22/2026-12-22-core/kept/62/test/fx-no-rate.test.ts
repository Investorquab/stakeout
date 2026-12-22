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

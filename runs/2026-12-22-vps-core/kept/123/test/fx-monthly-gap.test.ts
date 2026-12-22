import { describe, expect, it } from "vitest";
import { monthlyRateOn, RateGapError } from "../src/fx";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";

describe("monthlyRateOn month gaps", () => {
  it("throws a RateGapError naming the table and the date when the month is absent", () => {
    const rates = hmrcUsdMonthly();
    expect(() => monthlyRateOn(rates, "2027-03-15")).toThrow(RateGapError);
    expect(() => monthlyRateOn(rates, "2027-03-15")).toThrow(`${rates.id} has no rate for the month of 2027-03-15`);
  });
});

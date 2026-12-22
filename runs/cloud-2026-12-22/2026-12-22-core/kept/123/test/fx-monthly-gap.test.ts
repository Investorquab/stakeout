import { describe, expect, it } from "vitest";
import { monthlyRateOn, RateGapError } from "../src/fx";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";

describe("monthlyRateOn missing month", () => {
  const rates = hmrcUsdMonthly();

  it("refuses a month it does not have with a RateGapError, not a TypeError", () => {
    const attempt = () => monthlyRateOn(rates, "2027-01-02");
    expect(attempt).toThrow(RateGapError);
    expect(attempt).not.toThrow(TypeError);
    expect(attempt).toThrow(`${rates.id} has no rate for the month of 2027-01-02`);
  });
});

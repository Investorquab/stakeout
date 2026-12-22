import { describe, expect, it } from "vitest";
import { monthlyRateOn, RateGapError } from "../src/fx";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";

describe("monthlyRateOn refusal message", () => {
  it("names the table and the requested date when the month is missing", () => {
    const table = hmrcUsdMonthly();
    let caught: unknown;
    try {
      monthlyRateOn(table, "2027-01-02");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(RateGapError);
    const message = (caught as Error).message;
    expect(message).toMatch(/has no rate for the month of 2027-01-02/);
    expect(message).toContain(table.id);
  });
});

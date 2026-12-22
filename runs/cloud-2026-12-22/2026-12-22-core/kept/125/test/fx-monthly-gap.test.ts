import { describe, expect, it } from "vitest";
import { monthlyRateOn, RateGapError } from "../src/fx";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";

describe("monthlyRateOn missing month error", () => {
  it("names the table and the requested date when the month has no row", () => {
    const table = hmrcUsdMonthly();
    const date = "2027-01-02";
    let caught: unknown;
    try {
      monthlyRateOn(table, date);
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(RateGapError);
    const message = (caught as Error).message;
    expect(message).toContain(table.id);
    expect(message).toContain(date);
    expect(message).toMatch(new RegExp(`${table.id}.*${date}`));
  });
});

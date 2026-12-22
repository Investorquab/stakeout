import { describe, expect, it } from "vitest";
import { ZA_USD_RATE } from "../src/packs/za-2027";

describe("South Africa 2027: USD exchange rate", () => {
  it("keeps the rate at the published 12-month average", () => {
    expect(ZA_USD_RATE.rate.toFixed()).toBe("16.4703");
  });

  it("labels the rate as provisional rather than the final 2027 average", () => {
    expect(ZA_USD_RATE.label.length).toBeGreaterThan(0);
    expect(ZA_USD_RATE.label).toMatch(/provisional/i);
  });

  it("cites the SARS average exchange rates Table A PDF", () => {
    expect(ZA_USD_RATE.source).toMatch(/^https:\/\/www\.sars\.gov\.za\//);
    expect(ZA_USD_RATE.source).toContain("Legal-Pub-AER-02-Average-Exchange-Rates-Table-A.pdf");
  });
});

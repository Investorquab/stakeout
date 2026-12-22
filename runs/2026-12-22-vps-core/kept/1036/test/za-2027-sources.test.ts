import { describe, expect, it } from "vitest";
import { za2027, ZA_USD_RATE } from "../src/packs/za-2027";

describe("South Africa 2027: rule sources", () => {
  it("gives every rule a non-empty source string", () => {
    for (const r of za2027.rules) {
      expect(typeof r.source, r.id).toBe("string");
      expect(r.source.trim(), r.id).not.toBe("");
    }
  });

  it("cites the average exchange rate table for za-rate", () => {
    const rule = za2027.rules.find((r) => r.id === "za-rate");
    expect(rule).toBeDefined();
    expect(rule?.source).toBe("SARS average exchange rates, Table A; Interpretation Note 63");
  });

  it("gives the USD rate a non-empty source link", () => {
    expect(ZA_USD_RATE.source).toMatch(/^https:\/\/www\.sars\.gov\.za\//);
  });
});

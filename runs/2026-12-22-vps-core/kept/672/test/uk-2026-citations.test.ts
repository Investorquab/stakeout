import { describe, expect, it } from "vitest";
import { uk2026 } from "../src/packs/uk-2026";

describe("UK 2026 pack citations", () => {
  it("names the HMRC monthly exchange rate source for the gbp-rate rule", () => {
    const rule = uk2026.rules.find((r) => r.id === "gbp-rate");
    expect(rule).toBeDefined();
    expect(rule?.source).toBe("HMRC monthly exchange rates, trade-tariff.service.gov.uk");
  });

  it("gives every rule a non-empty source and url", () => {
    for (const r of uk2026.rules) {
      expect(r.source.trim(), r.id).not.toBe("");
      expect(r.url.trim(), r.id).not.toBe("");
    }
  });
});

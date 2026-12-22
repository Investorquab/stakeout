import { describe, expect, it } from "vitest";
import { uk2026 } from "../src/packs/uk-2026";

describe("UK 2026 to 2027 pack rules", () => {
  it("gives every rule a non-empty source and a url", () => {
    expect(uk2026.rules.length).toBeGreaterThan(0);
    for (const rule of uk2026.rules) {
      expect(rule.source.trim(), `rule ${rule.id} source`).not.toBe("");
      expect(rule.url, `rule ${rule.id} url`).toBeTruthy();
    }
  });

  it("cites the HMRC CRYPTO22200 manual reference on the same-day rule", () => {
    const sameDay = uk2026.rules.find((r) => r.id === "same-day");
    expect(sameDay).toBeDefined();
    expect(sameDay?.source).toContain("HMRC Cryptoassets Manual");
    expect(sameDay?.source).toContain("CRYPTO22200");
  });
});

import { describe, expect, it } from "vitest";
import { uk2026 } from "../src/packs/uk-2026";

describe("UK 2026 rule sources", () => {
  it("gives every rule a non-empty source", () => {
    expect(uk2026.rules.length).toBeGreaterThan(0);
    for (const r of uk2026.rules) {
      expect(r.source.trim(), r.id).not.toBe("");
    }
  });

  it("cites the HMRC manual paragraph for the income rule", () => {
    const income = uk2026.rules.find((r) => r.id === "uk-income");
    expect(income).toBeDefined();
    expect(income?.source).toBe("HMRC Cryptoassets Manual, CRYPTO21250");
  });
});

import { describe, expect, it } from "vitest";
import { za2027 } from "../src/packs/za-2027";

describe("South Africa 2027: rule text", () => {
  it("gives every rule a non-empty text string", () => {
    expect(za2027.rules.length).toBeGreaterThan(0);
    for (const r of za2027.rules) {
      expect(typeof r.text, r.id).toBe("string");
      expect(r.text.trim().length, r.id).toBeGreaterThan(0);
    }
  });

  it("keeps the za-revenue rule's wording", () => {
    const revenue = za2027.rules.find((r) => r.id === "za-revenue");
    expect(revenue).toBeDefined();
    expect(revenue?.text).toContain(
      "Frequent, business-like trading is taxed as ordinary income",
    );
  });
});

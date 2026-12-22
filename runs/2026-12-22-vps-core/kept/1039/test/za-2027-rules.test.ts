import { describe, expect, it } from "vitest";
import { za2027 } from "../src/packs/za-2027";

describe("South Africa 2027: rule ids", () => {
  it("gives every rule a non-empty string id", () => {
    for (const r of za2027.rules) {
      expect(typeof r.id, JSON.stringify(r)).toBe("string");
      expect(r.id.length, JSON.stringify(r)).toBeGreaterThan(0);
    }
  });
  it("keeps rule ids unique across the pack", () => {
    const ids = za2027.rules.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("has the za-revenue rule, stating that frequent trading is ordinary income", () => {
    const rule = za2027.rules.find((r) => r.id === "za-revenue");
    expect(rule).toBeDefined();
    expect(rule?.text.startsWith("Frequent, business-like trading")).toBe(true);
  });
});

import { describe, expect, it } from "vitest";
import { za2027 } from "../src/packs/za-2027";

describe("South Africa 2027: rule sources", () => {
  it("gives every rule a non-empty source citation", () => {
    for (const r of za2027.rules) {
      expect(typeof r.source, r.id).toBe("string");
      expect(r.source.trim().length, r.id).toBeGreaterThan(0);
    }
  });

  it("cites the SARS CGT rates and the R50,000 annual exclusion for za-capital", () => {
    const rule = za2027.rules.find((r) => r.id === "za-capital");
    expect(rule).toBeDefined();
    expect(rule?.source).toContain("Capital Gains Tax rates");
    expect(rule?.source).toContain("R50,000");
  });
});

import { describe, expect, it } from "vitest";
import { za2027 } from "../src/packs/za-2027";

describe("South Africa 2027 pack rules", () => {
  it("explains the average exchange rate and the 12 months to November 2026 fallback", () => {
    const rule = za2027.rules.find((r) => r.id === "za-rate");
    expect(rule).toBeDefined();
    const text = rule?.text ?? "";
    expect(text.trim()).not.toBe("");
    expect(text).toContain("average exchange rate");
    expect(text).toContain("12 months to November 2026");
  });

  it("gives every rule a non-empty text", () => {
    for (const rule of za2027.rules) {
      expect(rule.text.trim(), `rule ${rule.id}`).not.toBe("");
    }
  });
});

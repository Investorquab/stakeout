import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

describe("ng-2026 pack rule sources", () => {
  it("gives every rule a non-empty, trimmed source", () => {
    expect(ng2026.rules.length).toBeGreaterThan(0);
    for (const rule of ng2026.rules) {
      expect(typeof rule.source).toBe("string");
      expect(rule.source.trim()).not.toBe("");
      expect(rule.source).toBe(rule.source.trim());
    }
  });

  it("keeps the PwC and KPMG attribution on the losses rule", () => {
    const losses = ng2026.rules.find((r) => r.id === "losses");
    expect(losses).toBeDefined();
    expect(losses?.source).toContain("PwC");
    expect(losses?.source).toContain("KPMG");
  });
});

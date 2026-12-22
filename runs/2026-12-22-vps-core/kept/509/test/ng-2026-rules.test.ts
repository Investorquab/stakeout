import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

describe("Nigeria 2026 pack rules", () => {
  it("has a losses rule that keeps virtual asset losses apart from other income", () => {
    const losses = ng2026.rules.find((r) => r.id === "losses");
    expect(losses).toBeDefined();
    const text = losses?.text ?? "";
    expect(text.trim().length).toBeGreaterThan(0);
    // Losses reduce same-year virtual asset gains.
    expect(text).toMatch(/reduce gains on virtual assets in the same year/);
    // Carried forward only against later virtual asset gains, not other income.
    expect(text).toMatch(/carried forward against later virtual asset gains/);
    expect(text).toMatch(/not against other income/);
  });

  it("gives every rule a non-empty id, text and source", () => {
    expect(ng2026.rules.length).toBeGreaterThan(0);
    for (const rule of ng2026.rules) {
      expect(typeof rule.id).toBe("string");
      expect(rule.id.trim().length).toBeGreaterThan(0);
      expect(typeof rule.text).toBe("string");
      expect(rule.text.trim().length).toBeGreaterThan(0);
      expect(typeof rule.source).toBe("string");
      expect(rule.source.trim().length).toBeGreaterThan(0);
    }
  });
});

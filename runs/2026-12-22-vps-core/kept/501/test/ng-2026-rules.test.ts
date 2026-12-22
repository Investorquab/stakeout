import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

describe("Nigeria 2026 rule list", () => {
  it("has the nil valuation rule with its exact text and source", () => {
    const nil = ng2026.rules.find((r) => r.id === "nil");
    expect(nil).toBeDefined();
    expect(nil?.text).toBe(
      "A token with no active market, or no issuer and no realisable value, is valued at nil.",
    );
    expect(nil?.source.endsWith("9.6(4) and 9.6(6)")).toBe(true);
  });

  it("gives every rule a non-empty id, text and source", () => {
    for (const rule of ng2026.rules) {
      expect(rule.id.length).toBeGreaterThan(0);
      expect(rule.text.length).toBeGreaterThan(0);
      expect(rule.source.length).toBeGreaterThan(0);
    }
  });
});

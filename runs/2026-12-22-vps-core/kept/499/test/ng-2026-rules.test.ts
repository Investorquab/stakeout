import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

describe("ng-2026 rule texts", () => {
  it("gives every rule a non-empty text", () => {
    expect(ng2026.rules.length).toBeGreaterThan(0);
    for (const rule of ng2026.rules) {
      expect(rule.text.trim(), `rule ${rule.id} has empty text`).not.toBe("");
    }
  });

  it("states the pair-price rule in full", () => {
    const rule = ng2026.rules.find((r) => r.id === "pair-price");
    expect(rule).toBeDefined();
    expect(rule?.text).toBe("A token with no dollar price is priced through its trading pair.");
  });
});

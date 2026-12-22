import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

describe("Nigeria 2026 rules", () => {
  it("lists the swap rule with its text and circular section", () => {
    const swap = ng2026.rules.find((r) => r.id === "swap");
    expect(swap).toBeDefined();
    expect(swap?.text).toBe("Every swap of one token for another is a disposal.");
    expect(swap?.source).toMatch(/9\.1\.2$/);
  });

  it("gives every rule a non-empty id, text and source", () => {
    expect(ng2026.rules.length).toBeGreaterThan(0);
    for (const rule of ng2026.rules) {
      expect(rule.id.trim()).not.toBe("");
      expect(rule.text.trim()).not.toBe("");
      expect(rule.source.trim()).not.toBe("");
    }
  });
});

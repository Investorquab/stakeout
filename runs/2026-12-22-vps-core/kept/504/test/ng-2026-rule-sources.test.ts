import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

describe("ng-2026 rule sources", () => {
  it("cites the CBN circular for the nil-valuation rule", () => {
    const nil = ng2026.rules.find((r) => r.id === "nil");
    expect(nil).toBeDefined();
    expect(nil?.source.trim()).not.toBe("");
    expect(nil?.source).toContain("9.6(4)");
    expect(nil?.source).toContain("9.6(6)");
  });

  it("gives every rule a non-empty source", () => {
    for (const rule of ng2026.rules) {
      expect(rule.source.trim(), `rule ${rule.id}`).not.toBe("");
    }
  });
});

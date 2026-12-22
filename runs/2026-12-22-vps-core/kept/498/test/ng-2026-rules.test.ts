import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

describe("ng-2026 rule catalogue", () => {
  it("has a pair-price rule with its text and source", () => {
    const rule = ng2026.rules.find((r) => r.id === "pair-price");
    expect(rule).toBeDefined();
    expect(rule?.text).toBe("A token with no dollar price is priced through its trading pair.");
    expect(rule?.source).toContain("9.2(2)");
  });

  it("gives every rule a non-empty, unique id", () => {
    const ids = ng2026.rules.map((r) => r.id);
    for (const id of ids) {
      expect(id.trim().length).toBeGreaterThan(0);
    }
    expect(new Set(ids).size).toBe(ids.length);
  });
});

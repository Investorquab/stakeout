import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

describe("ng-2026 rule table", () => {
  it("has a nil-valuation rule with the expected text", () => {
    const nil = ng2026.rules.find((r) => r.id === "nil");
    expect(nil).toBeDefined();
    expect(nil?.text).toBe(
      "A token with no active market, or no issuer and no realisable value, is valued at nil.",
    );
  });

  it("gives every rule a non-empty, unique id", () => {
    const ids = ng2026.rules.map((r) => r.id);
    for (const id of ids) {
      expect(typeof id).toBe("string");
      expect(id.trim().length).toBeGreaterThan(0);
    }
    expect(new Set(ids).size).toBe(ids.length);
  });
});

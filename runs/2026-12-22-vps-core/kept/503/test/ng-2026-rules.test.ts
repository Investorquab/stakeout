import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

describe("ng-2026 pack rules", () => {
  it("states the nil rule text and cites its source", () => {
    const rule = ng2026.rules.find((r) => r.id === "nil");
    expect(rule).toBeDefined();
    expect(rule?.text).toBe(
      "A token with no active market, or no issuer and no realisable value, is valued at nil.",
    );
    expect(rule?.source.trim().length).toBeGreaterThan(0);
  });

  it("gives every rule non-empty text", () => {
    for (const rule of ng2026.rules) {
      expect(rule.text.trim().length, `rule ${rule.id}`).toBeGreaterThan(0);
    }
  });
});

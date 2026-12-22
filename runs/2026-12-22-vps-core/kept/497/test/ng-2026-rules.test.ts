import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

describe("ng-2026 rule entries", () => {
  it("gives every rule a non-empty string id, text and source", () => {
    expect(ng2026.rules.length).toBeGreaterThan(0);
    for (const rule of ng2026.rules) {
      expect(typeof rule.id).toBe("string");
      expect(rule.id.length).toBeGreaterThan(0);
      expect(typeof rule.text).toBe("string");
      expect(rule.text.length).toBeGreaterThan(0);
      expect(typeof rule.source).toBe("string");
      expect(rule.source.length).toBeGreaterThan(0);
    }
  });

  it("has a pair-price rule with its text and circular citation", () => {
    const pair = ng2026.rules.find((r) => r.id === "pair-price");
    expect(pair).toBeDefined();
    expect(pair?.text).toBe("A token with no dollar price is priced through its trading pair.");
    expect(pair?.source).toBe(
      "NRS Information Circular 2026/21, Guidelines on the Taxation of Virtual Assets (31 Jul 2026), 9.2(2)",
    );
  });
});

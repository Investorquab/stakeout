import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

describe("ng-2026 rules table", () => {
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

  it("keeps the own-move rule with its text and circular paragraph", () => {
    const rule = ng2026.rules.find((r) => r.id === "own-move");
    expect(rule).toBeDefined();
    expect(rule?.text).toBe("Moving coins between your own wallets is not a disposal.");
    expect(rule?.source.endsWith("7.2.2")).toBe(true);
  });
});

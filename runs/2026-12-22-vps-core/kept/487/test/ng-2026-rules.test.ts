import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

describe("ng-2026 pack rules", () => {
  it("gives every rule a non-empty text", () => {
    expect(ng2026.rules.length).toBeGreaterThan(0);
    for (const rule of ng2026.rules) {
      expect(rule.text.trim(), `rule ${rule.id} has empty text`).not.toBe("");
    }
  });

  it("states the own-move rule text exactly", () => {
    const rule = ng2026.rules.find((r) => r.id === "own-move");
    expect(rule?.text).toBe("Moving coins between your own wallets is not a disposal.");
  });
});

import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

describe("ng-2026 rule text", () => {
  it("states the swap rule in full", () => {
    const swap = ng2026.rules.find((r) => r.id === "swap");
    expect(swap).toBeDefined();
    expect(swap?.text).toBe("Every swap of one token for another is a disposal.");
  });

  it("gives every rule a non-empty text", () => {
    for (const rule of ng2026.rules) {
      expect(rule.text.trim().length, `rule ${rule.id}`).toBeGreaterThan(0);
    }
  });
});

import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

describe("ng-2026 rule list", () => {
  it("has a 'swap' rule with the disposal text", () => {
    const swap = ng2026.rules.find((r) => r.id === "swap");
    expect(swap).toBeDefined();
    expect(swap?.text).toBe("Every swap of one token for another is a disposal.");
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

import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

describe("ng-2026 pack rules", () => {
  it("has non-empty, unique rule ids", () => {
    const ids = ng2026.rules.map((r) => r.id);
    for (const id of ids) {
      expect(id).not.toBe("");
      expect(id.trim().length).toBeGreaterThan(0);
    }
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("includes the own-move rule with its expected text and source", () => {
    const rule = ng2026.rules.find((r) => r.id === "own-move");
    expect(rule).toBeDefined();
    expect(rule?.text).toBe("Moving coins between your own wallets is not a disposal.");
    expect(rule?.source).toBe(
      "NRS Information Circular 2026/21, Guidelines on the Taxation of Virtual Assets (31 Jul 2026), 7.2.2",
    );
  });
});

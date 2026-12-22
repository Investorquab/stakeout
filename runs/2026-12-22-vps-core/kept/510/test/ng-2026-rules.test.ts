import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

describe("Nigeria 2026 rule pack", () => {
  it("gives every rule a non-empty id, and no two rules share one", () => {
    const ids = ng2026.rules.map((r) => r.id);
    for (const id of ids) {
      expect(id.trim().length).toBeGreaterThan(0);
    }
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("has a 'losses' rule that says losses carry forward against later virtual asset gains", () => {
    const losses = ng2026.rules.find((r) => r.id === "losses");
    expect(losses).toBeDefined();
    expect(losses?.text).toMatch(/carried forward against later virtual asset gains/);
  });
});

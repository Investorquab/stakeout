import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

describe("ng-2026 rule catalogue", () => {
  it("gives every rule a non-empty, unique id", () => {
    const ids = ng2026.rules.map((r) => r.id);
    for (const id of ids) {
      expect(id.trim().length).toBeGreaterThan(0);
    }
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("has a cbn-rate entry that mentions the CBN NFEM rate", () => {
    const rule = ng2026.rules.find((r) => r.id === "cbn-rate");
    expect(rule).toBeDefined();
    expect(rule?.text).toContain("CBN NFEM rate");
  });
});

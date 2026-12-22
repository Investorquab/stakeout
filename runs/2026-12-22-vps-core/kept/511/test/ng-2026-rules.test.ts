import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

describe("Nigeria 2026 pack rules", () => {
  it("gives every rule non-empty text", () => {
    expect(ng2026.rules.length).toBeGreaterThan(0);
    for (const rule of ng2026.rules) {
      expect(rule.text.trim(), `rule ${rule.id} has empty text`).not.toBe("");
    }
  });

  it("states the virtual asset loss carry-forward rule", () => {
    const losses = ng2026.rules.find((rule) => rule.id === "losses");
    expect(losses).toBeDefined();
    expect(losses?.text).toContain("carried forward");
    expect(losses?.text).toContain("not against other income");
  });
});

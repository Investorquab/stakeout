import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

describe("Nigeria 2026 pack rule entries", () => {
  it("has exactly one cbn-rate entry describing the NFEM rate and disposal date", () => {
    const matches = ng2026.rules.filter((r) => r.id === "cbn-rate");
    expect(matches).toHaveLength(1);
    const [rule] = matches;
    expect(rule.text).toContain("CBN NFEM rate");
    expect(rule.text).toContain("disposal date");
    expect(rule.source).toContain("9.3.3");
    expect(rule.source).toContain("9.4(2)");
  });

  it("gives every rule a non-empty id, text and source", () => {
    for (const rule of ng2026.rules) {
      expect(rule.id, JSON.stringify(rule)).toBeTruthy();
      expect(rule.text, JSON.stringify(rule)).toBeTruthy();
      expect(rule.source, JSON.stringify(rule)).toBeTruthy();
    }
  });
});

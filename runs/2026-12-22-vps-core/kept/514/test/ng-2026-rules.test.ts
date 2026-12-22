import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

describe("ng-2026 pack rules", () => {
  it("includes a rule with id 'bands' pinned to its text and source", () => {
    const bands = ng2026.rules.find((r) => r.id === "bands");
    expect(bands).toBeDefined();
    expect(bands?.text).toBe(
      "Net gains and crypto income join your other taxable income and are taxed at 0%, 15%, 18%, 21%, 23% and 25% bands.",
    );
    expect(bands?.source).toBe("Nigeria Tax Act 2025, personal income tax bands from 1 Jan 2026");
  });

  it("gives every rule a non-empty, unique id", () => {
    const ids = ng2026.rules.map((r) => r.id);
    for (const id of ids) {
      expect(id.trim().length).toBeGreaterThan(0);
    }
    expect(new Set(ids).size).toBe(ids.length);
  });
});

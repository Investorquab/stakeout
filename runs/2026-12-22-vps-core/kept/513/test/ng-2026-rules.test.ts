import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

describe("ng-2026 pack rules", () => {
  it("every rule has a non-empty id, text and source", () => {
    for (const rule of ng2026.rules) {
      expect(typeof rule.id).toBe("string");
      expect(rule.id.length).toBeGreaterThan(0);
      expect(typeof rule.text).toBe("string");
      expect(rule.text.length).toBeGreaterThan(0);
      expect(typeof rule.source).toBe("string");
      expect(rule.source.length).toBeGreaterThan(0);
    }
  });

  it("includes a 'bands' rule that lists the 0% to 25% personal income tax bands", () => {
    const bands = ng2026.rules.find((rule) => rule.id === "bands");
    expect(bands).toBeDefined();
    if (!bands) return;
    expect(bands.text.length).toBeGreaterThan(0);
    for (const rate of ["0%", "15%", "18%", "21%", "23%", "25%"]) {
      expect(bands.text).toContain(rate);
    }
    expect(bands.source).toBe("Nigeria Tax Act 2025, personal income tax bands from 1 Jan 2026");
  });
});

import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

describe("ng-2026 explanatory rules", () => {
  it("gives every rule a non-empty text", () => {
    expect(ng2026.rules.length).toBeGreaterThan(0);
    for (const rule of ng2026.rules) {
      expect(typeof rule.text).toBe("string");
      expect(rule.text.trim().length, `rule ${rule.id} has empty text`).toBeGreaterThan(0);
    }
  });

  it("states the progressive bands with every rate", () => {
    const bands = ng2026.rules.find((rule) => rule.id === "bands");
    expect(bands).toBeDefined();
    for (const rate of ["0%", "15%", "18%", "21%", "23%", "25%"]) {
      expect(bands?.text).toContain(rate);
    }
  });
});

import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

describe("ng-2026 pack sources", () => {
  it("lists the Nigeria Tax Act 2025 as a source", () => {
    expect(ng2026.sources).toContain("Nigeria Tax Act 2025");
  });

  it("has only non-empty string entries", () => {
    for (const source of ng2026.sources) {
      expect(typeof source).toBe("string");
      expect(source.trim().length).toBeGreaterThan(0);
    }
  });
});

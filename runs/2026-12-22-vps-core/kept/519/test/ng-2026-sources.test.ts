import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

describe("Nigeria 2026 pack sources", () => {
  it("cites the CBN NFEM official rate source by its exact name", () => {
    expect(ng2026.sources).toContain("CBN NFEM official rate, cbn.gov.ng Exchange Rates");
  });

  it("has no empty source entries", () => {
    for (const source of ng2026.sources) {
      expect(source).not.toBe("");
    }
    expect(ng2026.sources.every((s) => s.trim().length > 0)).toBe(true);
  });
});

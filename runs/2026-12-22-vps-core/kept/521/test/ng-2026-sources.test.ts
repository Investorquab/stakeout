import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

describe("ng-2026 pack sources", () => {
  it("lists the KPMG Nigeria Digital Frontier alert", () => {
    expect(ng2026.sources).toContain("KPMG Nigeria, Taxing the Digital Frontier (Oct 2026)");
  });

  it("has no empty source entries", () => {
    for (const source of ng2026.sources) {
      expect(source).not.toBe("");
    }
  });
});

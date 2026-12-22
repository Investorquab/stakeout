import { describe, expect, it } from "vitest";
import { uk2026 } from "../src/packs/uk-2026";

describe("UK 2026 to 2027 pack sources", () => {
  it("lists the HMRC monthly exchange rates source by its exact name", () => {
    expect(uk2026.sources).toContain("HMRC monthly exchange rates");
  });

  it("has only non-empty source entries", () => {
    expect(uk2026.sources.length).toBeGreaterThan(0);
    expect(uk2026.sources.every((s) => s.trim().length > 0)).toBe(true);
  });
});

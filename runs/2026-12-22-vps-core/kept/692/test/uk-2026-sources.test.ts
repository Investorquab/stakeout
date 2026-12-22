import { describe, expect, it } from "vitest";
import { uk2026 } from "../src/packs/uk-2026";

describe("UK 2026 to 2027 pack sources", () => {
  it("cites the Capital Gains Tax rates page at index 2", () => {
    expect(uk2026.sources[2]).toBe("gov.uk, Capital Gains Tax rates and allowances");
  });

  it("has no empty source entry", () => {
    expect(uk2026.sources).not.toContain("");
    for (const source of uk2026.sources) {
      expect(source.trim()).not.toBe("");
    }
  });
});

import { describe, expect, it } from "vitest";
import { uk2026 } from "../src/packs/uk-2026";

describe("UK 2026 pack sources", () => {
  it("cites the manual section used by the uk-income rule", () => {
    expect(uk2026.sources).toContain("HMRC Cryptoassets Manual, CRYPTO21250");
  });

  it("has no empty source entries", () => {
    for (const source of uk2026.sources) {
      expect(source.trim(), source).not.toBe("");
    }
  });
});

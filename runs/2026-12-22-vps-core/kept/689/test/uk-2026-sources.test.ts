import { describe, expect, it } from "vitest";
import { uk2026 } from "../src/packs/uk-2026";

describe("UK 2026 pack sources", () => {
  it("lists the four original sources in order", () => {
    expect(uk2026.sources).toEqual([
      "HMRC Cryptoassets Manual, CRYPTO22100, CRYPTO22200 and examples CRYPTO22251 to CRYPTO22256",
      "HMRC Cryptoassets Manual, CRYPTO21250",
      "gov.uk, Capital Gains Tax rates and allowances",
      "HMRC monthly exchange rates",
    ]);
  });

  it("has length 4 and includes the CRYPTO22100 citation", () => {
    expect(uk2026.sources).toHaveLength(4);
    expect(uk2026.sources.some((s) => s.includes("CRYPTO22100"))).toBe(true);
  });
});

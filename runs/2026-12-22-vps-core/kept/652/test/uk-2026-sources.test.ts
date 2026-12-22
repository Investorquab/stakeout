import { describe, expect, it } from "vitest";
import { uk2026 } from "../src/packs/uk-2026";

const MANUAL = "HMRC Cryptoassets Manual";

describe("UK 2026 rule sources", () => {
  it("cites the uk-pool rule to HMRC Cryptoassets Manual CRYPTO22200", () => {
    const pool = uk2026.rules.find((r) => r.id === "uk-pool");
    expect(pool).toBeDefined();
    expect(pool?.source).toBe(`${MANUAL}, CRYPTO22200`);
  });

  it("gives every rule a non-empty source", () => {
    for (const r of uk2026.rules) {
      expect(r.source.trim(), r.id).not.toBe("");
    }
  });

  it("starts every manual-based rule source with the manual reference", () => {
    for (const r of uk2026.rules.filter((x) => x.url.includes("cryptoassets-manual"))) {
      expect(r.source.startsWith(`${MANUAL}, CRYPTO`), r.id).toBe(true);
    }
  });
});

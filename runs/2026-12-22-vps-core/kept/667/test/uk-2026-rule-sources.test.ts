import { describe, expect, it } from "vitest";
import { uk2026 } from "../src/packs/uk-2026";

describe("UK 2026 to 2027 rule references", () => {
  it("gives every rule a non-empty source and url", () => {
    expect(uk2026.rules.length).toBeGreaterThan(0);
    for (const rule of uk2026.rules) {
      expect(rule.source.trim(), `rule ${rule.id} source`).not.toBe("");
      expect(rule.url, `rule ${rule.id} url`).toBeTruthy();
    }
  });

  it("cites the HMRC manual and example for the pool rule", () => {
    const pool = uk2026.rules.find((rule) => rule.id === "pool");
    expect(pool).toBeDefined();
    expect(pool?.source).toContain("HMRC Cryptoassets Manual");
    expect(pool?.source).toContain("CRYPTO22200");
    expect(pool?.source).toContain("example CRYPTO22251");
    expect(pool?.url).toContain("crypto22251");
  });
});

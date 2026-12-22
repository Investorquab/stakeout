import { describe, expect, it } from "vitest";
import { uk2026 } from "../src/packs/uk-2026";

describe("UK 2026 rule citations", () => {
  it("gives every rule a non-empty source and url", () => {
    expect(uk2026.rules.length).toBeGreaterThan(0);
    for (const r of uk2026.rules) {
      expect(r.source.trim(), `${r.id} source`).not.toBe("");
      expect(r.url.trim(), `${r.id} url`).not.toBe("");
    }
  });

  it("cites the CGT rates page for uk-rates", () => {
    const rule = uk2026.rules.find((r) => r.id === "uk-rates");
    expect(rule?.source).toBe("gov.uk, Capital Gains Tax rates and allowances, 2026 to 2027");
  });
});

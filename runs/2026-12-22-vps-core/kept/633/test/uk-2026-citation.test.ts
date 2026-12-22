import { describe, expect, it } from "vitest";
import { uk2026 } from "../src/packs/uk-2026";

const MANUAL_NAME = "HMRC Cryptoassets Manual";

describe("UK 2026 pack citations", () => {
  it("cites the HMRC Cryptoassets Manual in every manual-sourced source line", () => {
    const manualSources = uk2026.sources.filter((s) => s.includes("CRYPTO"));
    expect(manualSources.length).toBeGreaterThan(0);
    for (const source of manualSources) {
      expect(source.startsWith(`${MANUAL_NAME}, `)).toBe(true);
    }
  });

  it("names the manual in each rule that cites CRYPTO paragraphs", () => {
    const manualRules = uk2026.rules.filter((r) => r.source.includes("CRYPTO"));
    expect(manualRules.length).toBeGreaterThan(0);
    for (const rule of manualRules) {
      expect(rule.source).not.toBe("");
      expect(rule.source.startsWith(`${MANUAL_NAME}, `)).toBe(true);
    }
  });
});

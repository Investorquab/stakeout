import { describe, expect, it } from "vitest";
import { uk2026 } from "../src/packs/uk-2026";

describe("UK 2026 to 2027 pack sources", () => {
  it("gives every source entry a non-empty string", () => {
    expect(uk2026.sources.length).toBeGreaterThan(0);
    for (const source of uk2026.sources) {
      expect(typeof source).toBe("string");
      expect(source.trim().length).toBeGreaterThan(0);
    }
  });

  it("cites the cryptoassets manual sections in the first source", () => {
    const first = uk2026.sources[0] ?? "";
    expect(first).toContain("CRYPTO22100");
    expect(first).toContain("CRYPTO22200");
    expect(first).toContain("CRYPTO22251 to CRYPTO22256");
  });
});

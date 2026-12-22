import { describe, expect, it } from "vitest";
import { uk2026 } from "../src/packs/uk-2026";

describe("UK 2026 to 2027 pack rules", () => {
  it("has a uk-rates entry that states the £3,000 allowance and the 18% and 24% rates", () => {
    const rates = uk2026.rules.find((r) => r.id === "uk-rates");
    expect(rates).toBeDefined();
    expect(rates?.text).toContain("£3,000 allowance");
    expect(rates?.text).toContain("18%");
    expect(rates?.text).toContain("24%");
  });

  it("gives every rule a non-empty, unique id", () => {
    const ids = uk2026.rules.map((r) => r.id);
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) {
      expect(id.trim()).not.toBe("");
    }
    expect(new Set(ids).size).toBe(ids.length);
  });
});

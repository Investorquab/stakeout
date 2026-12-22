import { describe, expect, it } from "vitest";
import { uk2026 } from "../src/packs/uk-2026";

describe("UK 2026 rule text", () => {
  it("states the uk-rates allowance, rates and basic rate band", () => {
    const rule = uk2026.rules.find((r) => r.id === "uk-rates");
    expect(rule).toBeDefined();
    const text = rule?.text ?? "";
    expect(text.trim()).not.toBe("");
    expect(text).toContain("£3,000 allowance");
    expect(text).toContain("18%");
    expect(text).toContain("24%");
    expect(text).toContain("£37,700");
  });

  it("gives every rule non-empty text, a source and a url", () => {
    for (const r of uk2026.rules) {
      expect(r.text.trim(), r.id).not.toBe("");
      expect(r.source.trim(), r.id).not.toBe("");
      expect((r.url ?? "").trim(), r.id).not.toBe("");
    }
  });
});

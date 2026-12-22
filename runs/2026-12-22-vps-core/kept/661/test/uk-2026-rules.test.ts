import { describe, expect, it } from "vitest";
import { uk2026 } from "../src/packs/uk-2026";

describe("UK 2026 rule text", () => {
  it("gives every rule a non-empty text", () => {
    expect(uk2026.rules.length).toBeGreaterThan(0);
    for (const r of uk2026.rules) {
      expect(r.text.trim(), r.id).not.toBe("");
    }
  });

  it("says the thirty-day rule matches tokens bought in the 30 days after the sale", () => {
    const rule = uk2026.rules.find((r) => r.id === "thirty-day");
    expect(rule).toBeDefined();
    expect(rule?.text).toMatch(/30 days after the sale/);
    expect(rule?.text).toMatch(/never enter the pool/);
  });
});

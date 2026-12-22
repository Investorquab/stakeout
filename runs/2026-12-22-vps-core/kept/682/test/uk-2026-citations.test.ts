import { describe, expect, it } from "vitest";
import { uk2026 } from "../src/packs/uk-2026";

describe("UK 2026 to 2027 citations", () => {
  it("gives every rule a non-empty source", () => {
    expect(uk2026.rules.length).toBeGreaterThan(0);
    for (const rule of uk2026.rules) {
      expect(rule.source.trim(), `rule ${rule.id} source`).not.toBe("");
    }
  });

  it("cites the losses rule to gov.uk's loss guidance", () => {
    const losses = uk2026.rules.find((rule) => rule.id === "uk-losses");
    expect(losses?.source).toBe("gov.uk, Capital Gains Tax: if you make a loss");
  });
});

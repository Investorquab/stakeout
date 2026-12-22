import { describe, expect, it } from "vitest";
import { uk2026 } from "../src/packs/uk-2026";

describe("uk-2026 rule text", () => {
  it("gives every rule non-empty text", () => {
    for (const r of uk2026.rules) {
      expect(r.text.trim(), r.id).not.toBe("");
    }
  });

  it("states both loss rules in the uk-losses entry", () => {
    const losses = uk2026.rules.find((r) => r.id === "uk-losses");
    expect(losses).toBeDefined();
    expect(losses?.text).toContain("Losses in the year reduce gains in full");
    expect(losses?.text).toContain(
      "Losses brought forward only bring gains down to the £3,000 allowance.",
    );
  });
});

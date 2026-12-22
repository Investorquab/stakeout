import { describe, expect, it } from "vitest";
import { uk2026 } from "../src/packs/uk-2026";

describe("uk-2026 pack notes", () => {
  it("gives every note a non-empty trimmed text", () => {
    expect(uk2026.rules.length).toBeGreaterThan(0);
    for (const r of uk2026.rules) {
      expect(r.text.trim(), r.id).not.toBe("");
    }
  });

  it("explains in the uk-income note that airdrops and income are taxed differently", () => {
    const note = uk2026.rules.find((r) => r.id === "uk-income");
    expect(note).toBeDefined();
    expect(note?.text).toMatch(/airdrop/i);
    expect(note?.text).toMatch(/income/i);
  });
});

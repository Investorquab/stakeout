import { describe, expect, it } from "vitest";
import { za2027 } from "../src/packs/za-2027";

describe("South Africa 2027: rule text", () => {
  it("states that a crypto-for-crypto exchange is a barter at market value", () => {
    const swap = za2027.rules.find((r) => r.id === "za-swap");
    expect(swap, "za-swap rule").toBeDefined();
    expect(swap?.text.trim().length).toBeGreaterThan(0);
    expect(swap?.text).toContain("barter");
    expect(swap?.text).toContain("market value");
  });

  it("gives every rule a non-empty text and source", () => {
    for (const r of za2027.rules) {
      expect(r.text.trim(), `${r.id} text`).not.toBe("");
      expect(r.source.trim(), `${r.id} source`).not.toBe("");
    }
  });
});

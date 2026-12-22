import { describe, expect, it } from "vitest";
import { za2027 } from "../src/packs/za-2027";

describe("South Africa 2027 rule sources", () => {
  it("gives every rule a non-empty source citation", () => {
    for (const rule of za2027.rules) {
      expect(typeof rule.source, rule.id).toBe("string");
      expect(rule.source.trim().length, rule.id).toBeGreaterThan(0);
    }
  });
  it("cites the draft crypto guide for the barter rule", () => {
    const swap = za2027.rules.find((r) => r.id === "za-swap");
    expect(swap?.source).toContain("Draft Guide to the Taxation of Crypto Assets");
  });
});

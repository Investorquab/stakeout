import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

describe("ng-2026 pack rules", () => {
  it("is non-empty", () => {
    expect(ng2026.rules.length).toBeGreaterThan(0);
  });

  it("contains the key rule ids", () => {
    const ids = ng2026.rules.map((r) => r.id);
    for (const id of ["swap", "fifo-usd", "nil", "bands"]) {
      expect(ids).toContain(id);
    }
  });

  it("gives every rule a non-empty text and source", () => {
    for (const rule of ng2026.rules) {
      expect(rule.text.trim().length, `rule ${rule.id} text`).toBeGreaterThan(0);
      expect(rule.source.trim().length, `rule ${rule.id} source`).toBeGreaterThan(0);
    }
  });

  it("lists exactly the expected rule ids, so any removal fails", () => {
    expect(ng2026.rules.map((r) => r.id)).toEqual([
      "swap",
      "own-move",
      "fifo-usd",
      "cbn-rate",
      "pair-price",
      "nil",
      "airdrop",
      "losses",
      "bands",
    ]);
  });
});

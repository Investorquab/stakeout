import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

describe("Nigeria 2026 rule text", () => {
  it("gives every rule a non-empty text and source", () => {
    expect(ng2026.rules.length).toBeGreaterThan(0);
    for (const rule of ng2026.rules) {
      expect(rule.text.trim(), `rule ${rule.id} text`).not.toBe("");
      expect(rule.source.trim(), `rule ${rule.id} source`).not.toBe("");
    }
  });

  it("states the airdrop rule as income at receipt", () => {
    const airdrop = ng2026.rules.find((rule) => rule.id === "airdrop");
    expect(airdrop?.text).toBe("Airdrops are income when received, at their value then.");
  });
});

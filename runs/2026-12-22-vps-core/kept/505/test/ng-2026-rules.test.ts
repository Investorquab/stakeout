import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

describe("Nigeria 2026 pack rules", () => {
  it("has an airdrop rule with the expected text and source", () => {
    const airdrop = ng2026.rules.find((r) => r.id === "airdrop");
    expect(airdrop).toBeDefined();
    expect(airdrop?.text).toBe("Airdrops are income when received, at their value then.");
    expect(airdrop?.source).toBe(
      "NRS Information Circular 2026/21, Guidelines on the Taxation of Virtual Assets (31 Jul 2026), 9.6(4)",
    );
  });

  it("gives every rule a non-empty string id, text and source", () => {
    expect(ng2026.rules.length).toBeGreaterThan(0);
    for (const rule of ng2026.rules as unknown[]) {
      const r = rule as Record<string, unknown>;
      expect(typeof r.id).toBe("string");
      expect(String(r.id).length).toBeGreaterThan(0);
      expect(typeof r.text).toBe("string");
      expect(String(r.text).length).toBeGreaterThan(0);
      expect(typeof r.source).toBe("string");
      expect(String(r.source).length).toBeGreaterThan(0);
    }
  });
});

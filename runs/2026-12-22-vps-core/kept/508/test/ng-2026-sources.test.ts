import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

const CIRCULAR =
  "NRS Information Circular 2026/21, Guidelines on the Taxation of Virtual Assets (31 Jul 2026)";

describe("ng-2026 rule citations", () => {
  it("cites the circular and section 9.6(4) for the airdrop rule", () => {
    const airdrop = ng2026.rules.find((r) => r.id === "airdrop");
    expect(airdrop).toBeDefined();
    expect(airdrop?.source).toBe(`${CIRCULAR}, 9.6(4)`);
    expect(airdrop?.source).not.toBe("");
    expect(airdrop?.source).toContain("9.6(4)");
  });

  it("gives every rule a non-empty source", () => {
    for (const rule of ng2026.rules) {
      expect(rule.source.trim(), `rule ${rule.id}`).not.toBe("");
    }
  });
});

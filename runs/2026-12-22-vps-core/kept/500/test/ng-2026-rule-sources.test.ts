import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

const CIRCULAR =
  "NRS Information Circular 2026/21, Guidelines on the Taxation of Virtual Assets (31 Jul 2026)";

describe("ng-2026 rule citations", () => {
  it("gives every rule a non-empty source", () => {
    expect(ng2026.rules.length).toBeGreaterThan(0);
    for (const rule of ng2026.rules) {
      expect(rule.source.trim(), `rule ${rule.id} source`).not.toBe("");
    }
  });

  it("cites the pair-price rule to section 9.2(2) of the circular", () => {
    const rule = ng2026.rules.find((r) => r.id === "pair-price");
    expect(rule).toBeDefined();
    expect(rule?.source).toBe(`${CIRCULAR}, 9.2(2)`);
  });
});

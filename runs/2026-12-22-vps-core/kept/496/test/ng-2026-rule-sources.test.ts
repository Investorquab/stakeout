import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

const CIRCULAR =
  "NRS Information Circular 2026/21, Guidelines on the Taxation of Virtual Assets (31 Jul 2026)";

describe("Nigeria 2026 pack rule sources", () => {
  it("gives every rule a non-empty source", () => {
    expect(ng2026.rules.length).toBeGreaterThan(0);
    for (const rule of ng2026.rules) {
      expect(rule.source.trim(), `rule ${rule.id}`).not.toBe("");
    }
  });

  it("cites the circular with 9.3.3 and 9.4(2) for cbn-rate", () => {
    const rule = ng2026.rules.find((r) => r.id === "cbn-rate");
    expect(rule).toBeDefined();
    expect(rule?.source).toBe(`${CIRCULAR}, 9.3.3 and 9.4(2)`);
    expect(rule?.source).toContain("9.3.3");
    expect(rule?.source).toContain("9.4(2)");
  });
});

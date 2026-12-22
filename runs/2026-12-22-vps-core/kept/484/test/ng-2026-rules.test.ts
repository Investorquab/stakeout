import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

const CIRCULAR =
  "NRS Information Circular 2026/21, Guidelines on the Taxation of Virtual Assets (31 Jul 2026)";

describe("Nigeria 2026 rule sources", () => {
  it("gives every rule a non-empty source", () => {
    expect(ng2026.rules.length).toBeGreaterThan(0);
    for (const rule of ng2026.rules) {
      expect(rule.source.trim(), `rule ${rule.id} has an empty source`).not.toBe("");
    }
  });

  it("cites the circular's section 9.1.2 for the swap rule", () => {
    const swap = ng2026.rules.find((r) => r.id === "swap");
    expect(swap?.source).toBe(`${CIRCULAR}, 9.1.2`);
    expect(swap?.source).toContain("9.1.2");
  });
});

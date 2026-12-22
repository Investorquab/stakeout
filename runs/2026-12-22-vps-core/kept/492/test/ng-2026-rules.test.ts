import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

const CIRCULAR =
  "NRS Information Circular 2026/21, Guidelines on the Taxation of Virtual Assets (31 Jul 2026)";

describe("Nigeria 2026 pack rules", () => {
  it("gives every rule a non-empty source", () => {
    expect(ng2026.rules.length).toBeGreaterThan(0);
    for (const rule of ng2026.rules) {
      expect(rule.source.trim(), `rule ${rule.id} has an empty source`).not.toBe("");
    }
  });

  it("cites sections 9.1 and 9.3 for the fifo-usd rule", () => {
    const rule = ng2026.rules.find((r) => r.id === "fifo-usd");
    expect(rule).toBeDefined();
    expect(rule?.source).toBe(`${CIRCULAR}, 9.1 and 9.3`);
    expect(rule?.source).toContain("9.1");
    expect(rule?.source).toContain("9.3");
  });
});

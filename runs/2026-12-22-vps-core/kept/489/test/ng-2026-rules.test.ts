import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

const CIRCULAR =
  "NRS Information Circular 2026/21, Guidelines on the Taxation of Virtual Assets (31 Jul 2026)";

describe("ng-2026 pack rules", () => {
  it("lists the FIFO-in-USD rule with its text and source", () => {
    const rule = ng2026.rules.find((r) => r.id === "fifo-usd");
    expect(rule).toBeDefined();
    expect(rule?.text).toBe("Gains are worked out in US dollars, first in first out across all your lots.");
    expect(rule?.source).toBe(`${CIRCULAR}, 9.1 and 9.3`);
  });

  it("gives every rule a non-empty id, text and source", () => {
    for (const rule of ng2026.rules) {
      expect(rule.id).not.toBe("");
      expect(rule.text).not.toBe("");
      expect(rule.source).not.toBe("");
    }
  });
});

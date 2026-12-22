import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

const CIRCULAR =
  "NRS Information Circular 2026/21, Guidelines on the Taxation of Virtual Assets (31 Jul 2026)";

describe("ng-2026 rules", () => {
  it("gives every rule a non-empty id", () => {
    for (const rule of ng2026.rules) {
      expect(rule.id.trim(), `rule with text "${rule.text}"`).not.toBe("");
    }
  });

  it("gives every rule a unique id", () => {
    const ids = ng2026.rules.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("has the fifo-usd rule with its expected text and source", () => {
    const rule = ng2026.rules.find((r) => r.id === "fifo-usd");
    expect(rule).toBeDefined();
    expect(rule?.text).toBe(
      "Gains are worked out in US dollars, first in first out across all your lots.",
    );
    expect(rule?.source).toBe(`${CIRCULAR}, 9.1 and 9.3`);
  });
});

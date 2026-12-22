import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

describe("Nigeria 2026 pack rule sources", () => {
  it("gives every rule a non-empty source", () => {
    for (const rule of ng2026.rules) {
      expect(rule.source.trim(), `rule ${rule.id}`).not.toBe("");
    }
  });

  it("cites the circular's section 7.2.2 for the own-move rule", () => {
    const rule = ng2026.rules.find((r) => r.id === "own-move");
    expect(rule?.source).toBe(
      "NRS Information Circular 2026/21, Guidelines on the Taxation of Virtual Assets (31 Jul 2026), 7.2.2",
    );
  });
});

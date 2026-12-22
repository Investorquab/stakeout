import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

describe("Nigeria 2026 pack rules", () => {
  it("gives every rule a non-empty text", () => {
    expect(ng2026.rules.length).toBeGreaterThan(0);
    for (const rule of ng2026.rules) {
      expect(rule.text.trim(), `rule ${rule.id}`).not.toBe("");
    }
  });

  it("states the fifo-usd rule in full", () => {
    const rule = ng2026.rules.find((r) => r.id === "fifo-usd");
    expect(rule).toBeDefined();
    expect(rule?.text).toBe(
      "Gains are worked out in US dollars, first in first out across all your lots.",
    );
  });
});

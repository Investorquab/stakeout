import { describe, expect, it } from "vitest";
import { uk2026 } from "../src/packs/uk-2026";

describe("UK 2026 to 2027 rule text", () => {
  it("states the pool rule in full", () => {
    const pool = uk2026.rules.find((r) => r.id === "pool");
    expect(pool?.text).toBe("Anything still left comes from the pool at its average cost.");
  });

  it("gives every rule a non-empty text", () => {
    expect(uk2026.rules.length).toBeGreaterThan(0);
    for (const rule of uk2026.rules) {
      expect(rule.text.trim(), `rule ${rule.id} has blank text`).not.toBe("");
    }
  });
});

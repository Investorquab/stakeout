import { describe, expect, it } from "vitest";
import { uk2026 } from "../src/packs/uk-2026";

describe("UK 2026 rule ids", () => {
  const ids = uk2026.rules.map((r) => r.id);

  it("are exactly the expected rules, in order", () => {
    expect(ids).toEqual([
      "uk-swap",
      "uk-pool",
      "same-day",
      "thirty-day",
      "pool",
      "gbp-rate",
      "uk-rates",
      "uk-losses",
      "uk-income",
    ]);
  });

  it("are non-empty strings", () => {
    for (const id of ids) {
      expect(typeof id).toBe("string");
      expect(id.length, `rule id "${id}"`).toBeGreaterThan(0);
    }
  });

  it("are unique", () => {
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("include uk-pool", () => {
    expect(ids).toContain("uk-pool");
  });
});

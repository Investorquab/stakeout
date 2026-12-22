import { describe, expect, it } from "vitest";
import { uk2026 } from "../src/packs/uk-2026";

describe("UK 2026 pack rule ids", () => {
  it("gives every rule a non-empty, unique id", () => {
    const ids = uk2026.rules.map((r) => r.id);
    for (const id of ids) {
      expect(id.trim().length).toBeGreaterThan(0);
    }
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("keeps the pool rule under the id \"pool\" with its text", () => {
    const pool = uk2026.rules.find((r) => r.id === "pool");
    expect(pool).toBeDefined();
    expect(pool?.text).toBe("Anything still left comes from the pool at its average cost.");
  });
});

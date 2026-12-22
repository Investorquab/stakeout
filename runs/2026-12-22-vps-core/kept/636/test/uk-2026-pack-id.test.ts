import { describe, expect, it } from "vitest";
import { uk2026 } from "../src/packs/uk-2026";

describe("UK 2026 pack metadata", () => {
  it("identifies the pack as uk-2026", () => {
    expect(uk2026.id).toBe("uk-2026");
    expect(uk2026.id.length).toBeGreaterThan(0);
  });
});

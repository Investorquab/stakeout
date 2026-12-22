import { describe, expect, it } from "vitest";
import { uk2026 } from "../src/packs/uk-2026";

describe("UK 2026 pack metadata", () => {
  it("names the pack", () => {
    expect(uk2026.name).toBe("UK 2026 to 2027");
    expect(uk2026.name.length).toBeGreaterThan(0);
  });

  it("identifies the pack, country and tax year", () => {
    expect(uk2026.id).toBe("uk-2026");
    expect(uk2026.country).toBe("GB");
    expect(uk2026.taxYear).toEqual({ start: "2026-04-06", end: "2027-04-05" });
  });
});

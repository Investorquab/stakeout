import { describe, expect, it } from "vitest";
import { uk2026 } from "../src/packs/uk-2026";

describe("uk-2026 pack metadata", () => {
  it("identifies the pack as the UK 2026 to 2027 pack for Great Britain", () => {
    expect(uk2026.id).toBe("uk-2026");
    expect(uk2026.country).toBe("GB");
    expect(uk2026.homeCurrency).toBe("GBP");
    expect(uk2026.taxYear).toEqual({ start: "2026-04-06", end: "2027-04-05" });
  });
});

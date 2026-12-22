import { describe, expect, it } from "vitest";
import { uk2026 } from "../src/packs/uk-2026";

describe("UK 2026 to 2027 pack", () => {
  it("reports its home currency as GBP", () => {
    expect(uk2026.homeCurrency).toBe("GBP");
  });

  it("has a non-empty ISO 4217 style home currency code", () => {
    expect(uk2026.homeCurrency).toMatch(/^[A-Z]{3}$/);
  });
});

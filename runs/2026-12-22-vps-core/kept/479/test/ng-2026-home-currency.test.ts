import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

describe("ng-2026 pack metadata", () => {
  it("declares NGN as the home currency", () => {
    expect(ng2026.homeCurrency).toBe("NGN");
  });

  it("is a non-empty currency code", () => {
    expect(ng2026.homeCurrency).toMatch(/^[A-Z]{3}$/);
  });
});

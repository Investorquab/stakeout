import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

describe("ng-2026 pack metadata", () => {
  it("names Nigeria as the country", () => {
    expect(ng2026.country).toBe("NG");
  });

  it("has a non-empty country code", () => {
    expect(ng2026.country.length).toBeGreaterThan(0);
  });
});

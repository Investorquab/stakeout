import { describe, expect, it } from "vitest";
import { za2027 } from "../src/packs/za-2027";

describe("South Africa 2027 pack metadata", () => {
  it("has the id 'za-2027'", () => {
    expect(za2027.id).toBe("za-2027");
  });

  it("is for ZA with the 2026-03-01 tax year start", () => {
    expect(za2027.country).toBe("ZA");
    expect(za2027.taxYear.start).toBe("2026-03-01");
  });
});

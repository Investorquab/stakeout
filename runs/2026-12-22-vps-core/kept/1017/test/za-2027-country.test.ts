import { describe, expect, it } from "vitest";
import { za2027 } from "../src/packs/za-2027";

describe("South Africa 2027: pack identity", () => {
  it("is tagged with the country code ZA", () => {
    expect(za2027.country).toBe("ZA");
  });
  it("is not tagged with an empty country code", () => {
    expect(za2027.country).not.toBe("");
    expect(za2027.country.length).toBeGreaterThan(0);
  });
});

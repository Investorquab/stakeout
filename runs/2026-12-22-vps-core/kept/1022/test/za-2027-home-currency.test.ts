import { describe, expect, it } from "vitest";
import { za2027 } from "../src/packs/za-2027";

describe("South Africa 2027: pack currency", () => {
  it("reports ZAR as its home currency", () => {
    expect(za2027.homeCurrency).toBe("ZAR");
  });
});

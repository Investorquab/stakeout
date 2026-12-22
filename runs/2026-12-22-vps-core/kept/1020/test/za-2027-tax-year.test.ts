import { describe, expect, it } from "vitest";
import { za2027 } from "../src/packs/za-2027";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

describe("South Africa 2027: tax year bounds", () => {
  it("runs from 1 March 2026 to 28 February 2027", () => {
    expect(za2027.taxYear.start).toBe("2026-03-01");
    expect(za2027.taxYear.end).toBe("2027-02-28");
  });
  it("uses valid ISO calendar dates for both bounds", () => {
    expect(za2027.taxYear.start).toMatch(ISO_DATE);
    expect(za2027.taxYear.end).toMatch(ISO_DATE);
    expect(Number.isNaN(Date.parse(za2027.taxYear.start))).toBe(false);
    expect(Number.isNaN(Date.parse(za2027.taxYear.end))).toBe(false);
  });
});

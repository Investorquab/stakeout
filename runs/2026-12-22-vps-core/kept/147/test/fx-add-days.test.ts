import { describe, expect, it } from "vitest";
import { addDays } from "../src/fx";

describe("addDays", () => {
  it("adds one day across a month boundary", () => {
    expect(addDays("2026-04-05", 1)).toBe("2026-04-06");
  });

  it("adds a week across a month boundary", () => {
    expect(addDays("2026-03-31", 7)).toBe("2026-04-07");
  });

  it("subtracts across a year boundary", () => {
    expect(addDays("2026-01-01", -1)).toBe("2025-12-31");
  });

  it("returns a bare YYYY-MM-DD date, not a timestamp", () => {
    expect(addDays("2026-04-05", 1)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(addDays("2026-01-01", -1)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

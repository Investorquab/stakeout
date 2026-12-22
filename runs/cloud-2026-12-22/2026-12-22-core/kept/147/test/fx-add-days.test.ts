import { describe, expect, it } from "vitest";
import { addDays } from "../src/fx";

describe("addDays", () => {
  it("returns a YYYY-MM-DD string, not a full ISO timestamp", () => {
    expect(addDays("2026-04-05", 1)).toBe("2026-04-06");
    expect(addDays("2026-03-31", 7)).toBe("2026-04-07");
  });

  it("crosses a month boundary", () => {
    expect(addDays("2026-02-27", 2)).toBe("2026-03-01");
    expect(addDays("2026-03-31", 1)).toBe("2026-04-01");
  });

  it("crosses a year boundary", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("subtracts days, including across a boundary", () => {
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
    expect(addDays("2026-04-06", 0)).toBe("2026-04-06");
  });
});

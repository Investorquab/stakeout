import { describe, expect, it } from "vitest";
import { addDays } from "../src/fx";

describe("addDays", () => {
  it("adds one whole day to a YYYY-MM-DD date", () => {
    expect(addDays("2026-04-05", 1)).toBe("2026-04-06");
  });

  it("subtracts days, crossing a month boundary", () => {
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("crosses a year boundary", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("adds zero days unchanged", () => {
    expect(addDays("2026-04-05", 0)).toBe("2026-04-05");
  });
});

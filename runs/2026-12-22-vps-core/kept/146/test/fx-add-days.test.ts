import { describe, expect, it } from "vitest";
import { addDays } from "../src/fx";

describe("addDays", () => {
  it("adds one day within a month", () => {
    expect(addDays("2026-04-05", 1)).toBe("2026-04-06");
  });

  it("rolls over the year end", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("subtracts days with a negative offset", () => {
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
});

import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";

const meta = {
  id: "test-table",
  pair: "NGN per USD",
  source: "test",
  retrieved: "2026-12-13",
};

describe("parseRateCsv date validation", () => {
  it("skips a row whose date has a prefix before a valid date", () => {
    const table = parseRateCsv("x2024-01-02,1.10\n2024-01-03,1.11", meta);
    expect(table.rows.map((r) => r.date)).toEqual(["2024-01-03"]);
    expect(table.rows[0]?.rate.toString()).toBe("1.11");
  });

  it("skips a row whose date has a suffix after a valid date", () => {
    const table = parseRateCsv("2024-01-02x,1.10\n2024-01-03,1.11", meta);
    expect(table.rows.map((r) => r.date)).toEqual(["2024-01-03"]);
  });
});

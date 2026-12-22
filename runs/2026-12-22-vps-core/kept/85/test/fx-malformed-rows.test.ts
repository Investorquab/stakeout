import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";

const meta = { id: "test-table", pair: "NGN per USD", source: "test", retrieved: "2026-12-13" };

describe("parseRateCsv malformed lines", () => {
  it("skips a valid date with no rate, and a date with no comma, keeping only the valid row", () => {
    const table = parseRateCsv("2024-01-02,\n2024-01-02\n2024-01-03,1400.5", meta);
    expect(table.rows.map((r) => r.date)).toEqual(["2024-01-03"]);
    expect(table.rows[0]?.rate.toString()).toBe("1400.5");
  });
});

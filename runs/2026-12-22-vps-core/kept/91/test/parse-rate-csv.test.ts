import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";

const meta = {
  id: "test-table",
  pair: "NGN per USD",
  source: "test",
  retrieved: "2026-12-13",
};

describe("parseRateCsv date validation", () => {
  it("drops a row whose date has trailing letters", () => {
    const table = parseRateCsv("2024-01-01x,1.10\n2024-01-02,1.20", meta);
    expect(table.rows.map((r) => r.date)).toEqual(["2024-01-02"]);
  });

  it("drops a row whose date has an extra trailing digit", () => {
    const table = parseRateCsv("2024-01-015,1.10\n2024-01-02,1.20", meta);
    expect(table.rows.map((r) => r.date)).toEqual(["2024-01-02"]);
  });
});

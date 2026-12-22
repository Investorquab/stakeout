import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";

const meta = {
  id: "test-table",
  pair: "NGN per USD",
  source: "test",
  retrieved: "2026-12-13",
};

describe("parseRateCsv incomplete lines", () => {
  it("drops well-formed date lines that have no rate", () => {
    const text = ["2024-01-02,1500.25", "2024-01-02,", "2024-01-03", "2024-01-04,1501.5"].join("\n");

    const table = parseRateCsv(text, meta);

    expect(table.rows.map((r) => [r.date, r.rate.toString()])).toEqual([
      ["2024-01-02", "1500.25"],
      ["2024-01-04", "1501.5"],
    ]);
  });
});

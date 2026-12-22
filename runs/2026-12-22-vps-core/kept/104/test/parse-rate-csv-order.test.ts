import { describe, expect, it } from "vitest";
import { D } from "../src/money";
import { parseRateCsv } from "../src/fx";

const meta = {
  id: "test-table",
  pair: "NGN per USD",
  source: "test",
  retrieved: "2026-12-13",
};

describe("parseRateCsv row order", () => {
  it("sorts shuffled rows ascending by date", () => {
    const text = [
      "2024-03-01,1500.00",
      "2024-01-15,1450.25",
      "2024-02-10,1475.10",
      "2024-01-02,1440.00",
      "2024-02-28,1490.75",
    ].join("\n");
    const table = parseRateCsv(text, meta);
    expect(table.rows.map((r) => r.date)).toEqual([
      "2024-01-02",
      "2024-01-15",
      "2024-02-10",
      "2024-02-28",
      "2024-03-01",
    ]);
  });

  it("sorts rows given in strictly descending date order", () => {
    const text = ["2024-03-01,3", "2024-02-01,2", "2024-01-01,1"].join("\n");
    const table = parseRateCsv(text, meta);
    expect(table.rows.map((r) => r.date)).toEqual(["2024-01-01", "2024-02-01", "2024-03-01"]);
  });

  it("keeps each rate attached to its own date after sorting", () => {
    const text = ["2024-03-01,1500.00", "2024-01-15,1450.25", "2024-02-10,1475.10"].join("\n");
    const table = parseRateCsv(text, meta);
    expect(table.rows.map((r) => [r.date, r.rate.toString()])).toEqual([
      ["2024-01-15", D("1450.25").toString()],
      ["2024-02-10", D("1475.10").toString()],
      ["2024-03-01", D("1500.00").toString()],
    ]);
  });
});

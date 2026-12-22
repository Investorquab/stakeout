import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";

const meta = { id: "test-usdngn", pair: "NGN per USD", source: "test", retrieved: "2026-12-13" };

describe("parseRateCsv row order", () => {
  it("sorts out-of-order date lines into ascending date order", () => {
    const csv = ["2024-03-01,1500.25", "2024-01-15,1450.10", "2024-02-09,1475.00"].join("\n");
    const table = parseRateCsv(csv, meta);
    expect(table.rows.map((r) => r.date)).toEqual(["2024-01-15", "2024-02-09", "2024-03-01"]);
  });

  it("keeps each rate paired with its own date after sorting", () => {
    const csv = ["2024-03-01,1500.25", "2024-01-15,1450.10", "2024-02-09,1475.00"].join("\n");
    const table = parseRateCsv(csv, meta);
    expect(table.rows.map((r) => [r.date, r.rate.toString()])).toEqual([
      ["2024-01-15", "1450.1"],
      ["2024-02-09", "1475"],
      ["2024-03-01", "1500.25"],
    ]);
  });
});

import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";

const meta = {
  id: "test-table",
  pair: "NGN per USD",
  source: "test",
  retrieved: "2026-12-13",
};

describe("parseRateCsv row order", () => {
  it("sorts shuffled CSV lines ascending by date and keeps each rate with its date", () => {
    const text = [
      "2024-03-01,1500.25",
      "2024-01-15,1450.10",
      "2024-02-10,1475.75",
    ].join("\n");

    const table = parseRateCsv(text, meta);

    expect(table.rows.map((r) => r.date)).toEqual(["2024-01-15", "2024-02-10", "2024-03-01"]);
    expect(table.rows.map((r) => r.rate.toString())).toEqual(["1450.1", "1475.75", "1500.25"]);
  });
});

import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";

const meta = {
  id: "test-table",
  pair: "NGN per USD",
  source: "test source",
  retrieved: "2026-01-01",
};

describe("parseRateCsv row order", () => {
  it("returns rows sorted ascending by date when the CSV is out of order", () => {
    const csv = ["date,rate", "2024-03-01,1500", "2024-01-15,1450", "2024-02-10,1480", "2024-01-02,1440"].join("\n");
    const table = parseRateCsv(csv, meta);
    expect(table.rows.map((r) => r.date)).toEqual(["2024-01-02", "2024-01-15", "2024-02-10", "2024-03-01"]);
  });

  it("keeps each rate with its own date when sorting", () => {
    const csv = "2024-03-01,1500\n2024-01-15,1450\n2024-02-10,1480";
    const table = parseRateCsv(csv, meta);
    const byDate = Object.fromEntries(table.rows.map((r) => [r.date, r.rate.toString()]));
    expect(byDate["2024-01-15"]).toBe("1450");
    expect(byDate["2024-02-10"]).toBe("1480");
    expect(byDate["2024-03-01"]).toBe("1500");
  });

  it("spreads the meta fields into the result", () => {
    const table = parseRateCsv("2024-01-15,1450\n2024-01-02,1440", meta);
    expect(table.id).toBe(meta.id);
    expect(table.pair).toBe(meta.pair);
    expect(table.source).toBe(meta.source);
    expect(table.retrieved).toBe(meta.retrieved);
  });
});

import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";

const meta = {
  id: "test-table",
  pair: "NGN per USD",
  source: "unit test",
  retrieved: "2026-12-13",
};

describe("parseRateCsv ordering", () => {
  it("sorts rows ascending by date when the CSV is out of order", () => {
    const text = ["2024-03-02,1410.75", "2024-01-15,1390.25", "2024-02-10,1400.5"].join("\n");
    const table = parseRateCsv(text, meta);
    expect(table.rows.map((r) => r.date)).toEqual(["2024-01-15", "2024-02-10", "2024-03-02"]);
    expect(table.rows.map((r) => r.rate.toString())).toEqual(["1390.25", "1400.5", "1410.75"]);
  });

  it("preserves the meta fields alongside the sorted rows", () => {
    const text = ["2024-03-02,1410.75", "2024-01-15,1390.25"].join("\n");
    const table = parseRateCsv(text, meta);
    expect(table.id).toBe(meta.id);
    expect(table.pair).toBe(meta.pair);
    expect(table.source).toBe(meta.source);
    expect(table.retrieved).toBe(meta.retrieved);
    expect(table.rows.length).toBe(2);
  });
});

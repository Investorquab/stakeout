import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";

const meta = {
  id: "test-pair",
  pair: "NGN per USD",
  source: "test",
  retrieved: "2026-12-13",
};

describe("parseRateCsv rate-less lines", () => {
  it("skips a dated line with no rate and a dated line with an empty rate", () => {
    const text = ["2024-01-01,1.5", "2024-01-02", "2024-01-02,", "2024-01-03,1.7"].join("\n");

    expect(() => parseRateCsv(text, meta)).not.toThrow();

    const table = parseRateCsv(text, meta);
    expect(table.rows.map((r) => r.date)).toEqual(["2024-01-01", "2024-01-03"]);
    expect(table.rows.map((r) => r.rate.toString())).toEqual(["1.5", "1.7"]);
  });

  it("skips a line with a rate but no date", () => {
    const text = ["2024-01-01,1.5", ",1.6"].join("\n");

    const table = parseRateCsv(text, meta);
    expect(table.rows.map((r) => r.date)).toEqual(["2024-01-01"]);
  });
});

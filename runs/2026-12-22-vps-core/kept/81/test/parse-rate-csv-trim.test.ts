import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";
import { D } from "../src/money";

const meta = {
  id: "test-usdngn",
  pair: "NGN per USD",
  source: "test",
  retrieved: "2026-12-22",
};

describe("parseRateCsv whitespace handling", () => {
  it("trims spaces around the date and rate fields of each line", () => {
    const table = parseRateCsv("2024-01-01 , 1.25\n 2024-01-02,1.30 ", meta);
    expect(table.rows).toEqual([
      { date: "2024-01-01", rate: D("1.25") },
      { date: "2024-01-02", rate: D("1.30") },
    ]);
  });
});

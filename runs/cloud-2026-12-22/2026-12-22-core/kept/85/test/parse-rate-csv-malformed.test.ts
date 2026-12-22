import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";

const meta = {
  id: "test-table",
  pair: "NGN per USD",
  source: "test",
  retrieved: "2026-12-22",
};

describe("parseRateCsv malformed rows", () => {
  it("skips a row missing its rate and keeps the valid row", () => {
    const text = "2024-01-02,1400.5\n2024-01-03,";
    let table: ReturnType<typeof parseRateCsv> | undefined;
    expect(() => {
      table = parseRateCsv(text, meta);
    }).not.toThrow();
    expect(table?.rows.map((r) => r.date)).toEqual(["2024-01-02"]);
    expect(table?.rows[0]?.rate.toString()).toBe("1400.5");
  });
});

import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";

const meta = {
  id: "test-table",
  pair: "NGN per USD",
  source: "test",
  retrieved: "2026-12-13",
};

describe("parseRateCsv date validation", () => {
  it.each(["x2024-01-02,1.10", "12024-01-02,1.10", "a2024-01-02,1.10"])(
    "skips a row whose date has a prefix before YYYY-MM-DD: %s",
    (malformed) => {
      const table = parseRateCsv(`2024-01-03,1.20\n${malformed}\n`, meta);

      expect(table.rows.map((r) => r.date)).toEqual(["2024-01-03"]);
      expect(table.rows.map((r) => r.rate.toString())).toEqual(["1.2"]);
    },
  );

  it("skips a row whose date has a suffix after YYYY-MM-DD", () => {
    const table = parseRateCsv("2024-01-03,1.20\n2024-01-02x,1.10\n", meta);

    expect(table.rows.map((r) => r.date)).toEqual(["2024-01-03"]);
  });
});

import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";

const meta = { id: "test-table", pair: "NGN per USD", source: "test", retrieved: "2024-01-05" };

describe("parseRateCsv date validation", () => {
  it("skips rows whose date has trailing garbage and keeps the valid row", () => {
    const text = [
      "2024-01-01x,1.1",
      "2024-01-011,1.2",
      "2024-01-01T00:00,1.3",
      "2024-01-02,1.5",
    ].join("\n");
    const table = parseRateCsv(text, meta);
    expect(table.rows.map((r) => ({ date: r.date, rate: r.rate.toString() }))).toEqual([
      { date: "2024-01-02", rate: "1.5" },
    ]);
  });
});

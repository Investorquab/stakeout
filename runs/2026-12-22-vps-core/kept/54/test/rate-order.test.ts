import { describe, expect, it } from "vitest";
import { type RateTable, rateOn } from "../src/fx";
import { D } from "../src/money";

const meta = { id: "test-table", pair: "NGN per USD", source: "test", retrieved: "2026-01-10" };

describe("rateOn with rows out of date order", () => {
  it("picks the latest qualifying date, not the last row in the table", () => {
    const table: RateTable = {
      ...meta,
      rows: [
        { date: "2026-01-05", rate: D("1500") },
        { date: "2026-01-02", rate: D("1400") },
        { date: "2026-01-03", rate: D("1450") },
      ],
    };
    const used = rateOn(table, "2026-01-06");
    expect(used.date).toBe("2026-01-05");
    expect(used.rate.toString()).toBe("1500");
  });

  it("keeps the later date when an earlier-dated row follows it in the table", () => {
    const table: RateTable = {
      ...meta,
      rows: [
        { date: "2026-01-03", rate: D("1450") },
        { date: "2026-01-02", rate: D("1400") },
      ],
    };
    const used = rateOn(table, "2026-01-03");
    expect(used.date).toBe("2026-01-03");
    expect(used.rate.toString()).toBe("1450");
  });
});

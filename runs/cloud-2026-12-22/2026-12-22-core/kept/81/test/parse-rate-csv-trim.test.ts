import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";
import { D } from "../src/money";

const meta = { id: "test-pair", pair: "NGN per USD", source: "test", retrieved: "2026-12-13" };

describe("parseRateCsv whitespace handling", () => {
  it("trims padding around date and rate so padded rows are kept", () => {
    const table = parseRateCsv("2024-01-02 , 1.25 \n2024-01-03,  1.30", meta);

    expect(table.rows.length).toBe(2);
    expect(table.rows[0]?.date).toBe("2024-01-02");
    expect(table.rows[0]?.rate.toString()).toBe(D("1.25").toString());
    expect(table.rows[1]?.date).toBe("2024-01-03");
    expect(table.rows[1]?.rate.toString()).toBe(D("1.30").toString());
  });
});

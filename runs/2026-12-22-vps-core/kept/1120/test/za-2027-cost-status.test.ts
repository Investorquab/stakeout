import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { computeZa2027 } from "../src/packs/za-2027";
import { leg, MAIN, opening, swap, USDC } from "./build";

const A = "MintA1111111111111111111111111111111111111";
const B = "MintB1111111111111111111111111111111111111";
const C = "MintC1111111111111111111111111111111111111";
const wallets = [{ address: MAIN, label: "Main", proof: "signed" as const }];
const SOLD_AT = "2026-06-01T10:00:00Z";

describe("South Africa 2027: counts by cost status", () => {
  it("counts only unknown-cost disposals as unknownCost, not every sale", () => {
    const report = computeZa2027(
      readLedger({
        wallets,
        opening: [
          // A: no cost recorded at all, so selling it is an unknown-cost sale.
          opening(MAIN, A, "100", null),
          // B: half the lot has a cost, half does not, so selling all of it is partial.
          opening(MAIN, B, "50", "50"),
          opening(MAIN, B, "50", null),
          // C: fully costed, so selling it is known.
          opening(MAIN, C, "100", "100"),
        ],
        events: [
          swap(MAIN, SOLD_AT, leg(A, "100", "500"), leg(USDC, "500", "500")),
          swap(MAIN, SOLD_AT, leg(B, "100", "900"), leg(USDC, "900", "900")),
          swap(MAIN, SOLD_AT, leg(C, "100", "800"), leg(USDC, "800", "800")),
        ],
      }),
    );

    expect(report.rows).toHaveLength(3);
    expect(report.counts.sales).toBe(3);
    expect(report.counts.unknownCost).toBe(1);
    expect(report.counts.partialCost).toBe(1);
    expect(report.counts.unknownCost).not.toBe(report.counts.sales);
  });
});

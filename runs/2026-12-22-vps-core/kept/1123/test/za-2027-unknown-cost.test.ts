import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { computeZa2027 } from "../src/packs/za-2027";
import { leg, MAIN, opening, swap, USDC } from "./build";

const TOK = "TokenMint1111111111111111111111111111111111";
const PART = "PartMint11111111111111111111111111111111111";
const wallets = [{ address: MAIN, label: "Main", proof: "signed" as const }];

describe("South Africa 2027: cost status counts", () => {
  it("counts each sale of coins with unknown cost, and no others", () => {
    const r = readLedger({
      wallets,
      // Bought 400 PART for $400, then sold 1,000: 600 PART have no recorded purchase (partial).
      // TOK is sold with no purchase at all (unknown cost), inside the 2027 tax year.
      opening: [opening(MAIN, USDC, "1000", "1000")],
      events: [
        swap(MAIN, "2026-04-01T10:00:00Z", leg(USDC, "400", "400"), leg(PART, "400", "400")),
        swap(MAIN, "2026-06-01T10:00:00Z", leg(PART, "1000", "1000"), leg(USDC, "1000", "1000")),
        swap(MAIN, "2026-07-01T10:00:00Z", leg(TOK, "1000", "1000"), leg(USDC, "1000", "1000")),
      ],
    });

    const report = computeZa2027(r);
    const unknownRows = report.rows.filter((row) => row.disposal.costStatus === "unknown");

    expect(unknownRows).toHaveLength(1);
    expect(unknownRows[0]?.disposal.mint).toBe(TOK);
    expect(report.counts.unknownCost).toBe(1);
    expect(report.counts.partialCost).toBe(1);
  });
});

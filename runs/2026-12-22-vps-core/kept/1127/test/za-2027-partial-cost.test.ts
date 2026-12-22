import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { computeZa2027 } from "../src/packs/za-2027";
import { BONK, leg, MAIN, opening, swap, USDC } from "./build";

const TOK = "TokenMint1111111111111111111111111111111111";
const wallets = [{ address: MAIN, label: "Main", proof: "signed" as const }];

describe("South Africa 2027: cost-status counts", () => {
  it("counts an in-year disposal with part of its cost unknown as partial", () => {
    const r = readLedger({
      wallets,
      // 4 BONK bought for $40; then 10 BONK sold for $200. 6 BONK have no known purchase: partial cost.
      // 5 TOK held from the opening, sold in full at known cost: not partial.
      opening: [opening(MAIN, USDC, "40", "40"), opening(MAIN, TOK, "5", "5")],
      events: [
        swap(MAIN, "2026-02-01T10:00:00Z", leg(USDC, "40", "40"), leg(BONK, "4", "40")),
        swap(MAIN, "2026-03-01T10:00:00Z", leg(BONK, "10", "200"), leg(USDC, "200", "200")),
        swap(MAIN, "2026-05-01T10:00:00Z", leg(TOK, "5", "10"), leg(USDC, "10", "10")),
      ],
    });
    const report = computeZa2027(r);

    const partial = report.rows.filter((row) => row.disposal.costStatus === "partial");
    expect(partial).toHaveLength(1);
    expect(partial[0]?.disposal.mint).toBe(BONK);
    expect(report.counts.partialCost).toBe(1);
  });
});

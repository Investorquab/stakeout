import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { computeZa2027 } from "../src/packs/za-2027";
import { BONK, leg, MAIN, opening, swap, USDC } from "./build";

const TOK = "TokenMint1111111111111111111111111111111111";
const wallets = [{ address: MAIN, label: "Main", proof: "signed" as const }];

describe("South Africa 2027: cost status counts", () => {
  it("counts a partly costed sale as partial and a fully uncosted sale as unknown", () => {
    const reading = readLedger({
      wallets,
      opening: [
        // Held from before the history starts: no cost recorded.
        opening(MAIN, TOK, "500", null),
        opening(MAIN, BONK, "100", null),
        opening(MAIN, USDC, "1000", "1000"),
      ],
      events: [
        // Buys 500 more TOK at a known cost of $500.
        swap(MAIN, "2026-04-01T10:00:00Z", leg(USDC, "500", "500"), leg(TOK, "500", "500")),
        // Sells 1,000 TOK: FIFO takes 500 uncosted, then 500 known. Partial.
        swap(MAIN, "2026-06-01T10:00:00Z", leg(TOK, "1000", "1200"), leg(USDC, "1200", "1200")),
        // Sells 100 BONK, all uncosted. Unknown.
        swap(MAIN, "2026-07-01T10:00:00Z", leg(BONK, "100", "50"), leg(USDC, "50", "50")),
      ],
    });

    const report = computeZa2027(reading);

    // Three disposals: the USDC spent on the first buy is also a swap disposal, with known cost.
    expect(report.counts.sales).toBe(3);
    expect(report.counts.partialCost).toBe(1);
    expect(report.counts.unknownCost).toBe(1);
    expect(report.rows.find((r) => r.disposal.mint === TOK)?.disposal.costStatus).toBe("partial");
    expect(report.rows.find((r) => r.disposal.mint === BONK)?.disposal.costStatus).toBe("unknown");
  });
});

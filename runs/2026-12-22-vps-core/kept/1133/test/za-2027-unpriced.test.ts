import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { computeZa2027 } from "../src/packs/za-2027";
import { leg, MAIN, opening, swap, USDC } from "./build";

const TOK = "TokenMint1111111111111111111111111111111111";
const wallets = [{ address: MAIN, label: "Main", proof: "signed" as const }];

describe("South Africa 2027: unpriced disposals are counted", () => {
  it("counts a sale with no price beside a priced one, leaving the other counts unchanged", () => {
    const reading = readLedger({
      wallets,
      opening: [opening(MAIN, USDC, "2000", "2000")],
      events: [
        // Buy 1,000 TOK for $1,000.
        swap(MAIN, "2026-04-01T10:00:00Z", leg(USDC, "1000", "1000"), leg(TOK, "1000", "1000")),
        // Priced sale of 500 TOK.
        swap(MAIN, "2026-06-01T10:00:00Z", leg(TOK, "500", "600"), leg(USDC, "600", "600")),
        // Unpriced sale of 500 TOK: neither leg has a market price.
        swap(MAIN, "2026-07-01T10:00:00Z", leg(TOK, "500", null), leg(USDC, "100", null)),
      ],
    });

    const r = computeZa2027(reading);

    expect(r.rows.filter((row) => row.status === "unpriced")).toHaveLength(1);
    expect(r.counts.unpriced).toBe(1);
    // Three disposals: the USDC spent on the buy, the priced sale, and the unpriced sale.
    expect(r.counts.sales).toBe(3);
    expect(r.counts.unknownCost).toBe(0);
    expect(r.counts.partialCost).toBe(0);
  });
});

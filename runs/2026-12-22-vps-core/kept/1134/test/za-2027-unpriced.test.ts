import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { D } from "../src/money";
import { computeZa2027, ZA_USD_RATE } from "../src/packs/za-2027";
import { BONK, DEAD, leg, MAIN, opening, swap, USDC } from "./build";

const TOK = "TokenMint1111111111111111111111111111111111";
const wallets = [{ address: MAIN, label: "Main", proof: "signed" as const }];

describe("South Africa 2027: unpriced sales are counted apart from all sales", () => {
  it("counts only the unpriced disposal as unpriced, not every sale in the year", () => {
    // Priced sale: 1,000 TOK held at $1,000 cost, sold for proceeds that give a R1,000 gain.
    const gainUsd = D(1000).div(ZA_USD_RATE.rate);
    const proceeds = D(1000).plus(gainUsd).toString();
    const reading = readLedger({
      wallets,
      opening: [opening(MAIN, TOK, "1000", "1000")],
      events: [
        swap(MAIN, "2026-06-01T10:00:00Z", leg(TOK, "1000", proceeds), leg(USDC, proceeds, proceeds)),
        // Unpriced sale: neither leg has a dollar value, so no gain can be computed.
        swap(MAIN, "2026-07-01T10:00:00Z", leg(DEAD, "5", null), leg(BONK, "1", null)),
      ],
    });

    const r = computeZa2027(reading);
    expect(r.rows.filter((row) => row.disposal.gainUsd !== null)).toHaveLength(1);
    expect(r.counts.sales).toBe(2);
    expect(r.counts.unpriced).toBe(1);
  });
});

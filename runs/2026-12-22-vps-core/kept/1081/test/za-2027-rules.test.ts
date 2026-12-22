import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { D } from "../src/money";
import { computeZa2027, ZA_USD_RATE } from "../src/packs/za-2027";
import { leg, MAIN, opening, swap, USDC } from "./build";

const TOK = "TokenMint1111111111111111111111111111111111";
const wallets = [{ address: MAIN, label: "Main", proof: "signed" as const }];

/** Buys 1,000 TOK for $1,000, then sells them for a gain of `gainZar` rand at the pack's rate. */
function yearWith(gainZar: number, sellAt = "2026-06-01T10:00:00Z") {
  const gainUsd = D(gainZar).div(ZA_USD_RATE.rate);
  const proceeds = D(1000).plus(gainUsd).toString();
  return readLedger({
    wallets,
    opening: [opening(MAIN, USDC, "1000", "1000")],
    events: [
      swap(MAIN, "2026-04-01T10:00:00Z", leg(USDC, "1000", "1000"), leg(TOK, "1000", "1000")),
      swap(MAIN, sellAt, leg(TOK, "1000", proceeds), leg(USDC, proceeds, proceeds)),
    ],
  });
}

describe("South Africa 2027: rules tagged on each disposal row", () => {
  it("gives a plain disposal exactly the three base rules", () => {
    const r = computeZa2027(yearWith(10_000));
    const row = r.rows.find((x) => x.disposal.mint === TOK);
    expect(row).toBeDefined();
    expect(row?.disposal.costFromOtherWallet).toBeFalsy();
    expect(row?.disposal.price.kind).not.toBe("nil");
    expect(row?.rules).toEqual(["za-swap", "za-fifo", "za-rate"]);
  });
});

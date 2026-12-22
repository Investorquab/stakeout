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

describe("South Africa 2027: disposal row status", () => {
  it("marks each priced disposal as counted with a non-null gainZar", () => {
    const r = computeZa2027(yearWith(100_000));
    const priced = r.rows.filter((row) => row.gainZar !== null);
    expect(priced.length).toBeGreaterThan(0);
    for (const row of priced) {
      expect(row.status, row.disposal.mint).toBe("counted");
    }
  });

  it("marks each row with a null gainUsd as unpriced with a null gainZar", () => {
    const r = computeZa2027(yearWith(100_000));
    for (const row of r.rows.filter((row) => row.disposal.gainUsd === null)) {
      expect(row.gainZar, row.disposal.mint).toBeNull();
      expect(row.status, row.disposal.mint).toBe("unpriced");
    }
  });
});

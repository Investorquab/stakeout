import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { D } from "../src/money";
import { computeZa2027, ZA_USD_RATE } from "../src/packs/za-2027";
import { BOT, leg, MAIN, move, opening, swap, USDC } from "./build";

const TOK = "TokenMint1111111111111111111111111111111111";
const signed = (address: string, label: string) => ({ address, label, proof: "signed" as const });

// Sells 1,000 TOK for a gain of R10,000 at the pack's rate, in the 2027 year.
const proceeds = D(1000).plus(D(10_000).div(ZA_USD_RATE.rate)).toString();
const buy = swap(MAIN, "2026-04-01T10:00:00Z", leg(USDC, "1000", "1000"), leg(TOK, "1000", "1000"));
const openingUsdc = [opening(MAIN, USDC, "1000", "1000")];

describe("South Africa 2027: own-move rule", () => {
  it("omits own-move when the cost came from the same wallet", () => {
    const r = readLedger({
      wallets: [signed(MAIN, "Main")],
      opening: openingUsdc,
      events: [
        buy,
        swap(MAIN, "2026-06-01T10:00:00Z", leg(TOK, "1000", proceeds), leg(USDC, proceeds, proceeds)),
      ],
    });
    const report = computeZa2027(r);
    const row = report.rows.find((x) => x.disposal.mint === TOK);
    expect(row?.disposal.costFromOtherWallet).toBe(false);
    expect(row?.rules).toEqual(["za-swap", "za-fifo", "za-rate"]);
    expect(row?.rules).not.toContain("own-move");
  });

  it("includes own-move when the cost was carried from another of your wallets", () => {
    const r = readLedger({
      wallets: [signed(MAIN, "Main"), signed(BOT, "Bot")],
      opening: openingUsdc,
      events: [
        buy,
        ...move(MAIN, BOT, "2026-05-01T09:00:00Z", leg(TOK, "1000", "1000")),
        swap(BOT, "2026-06-01T10:00:00Z", leg(TOK, "1000", proceeds), leg(USDC, proceeds, proceeds)),
      ],
    });
    const report = computeZa2027(r);
    const row = report.rows.find((x) => x.disposal.mint === TOK);
    expect(row?.disposal.costFromOtherWallet).toBe(true);
    expect(row?.rules).toContain("own-move");
    expect(row?.rules).toEqual(["za-swap", "za-fifo", "za-rate", "own-move"]);
  });
});

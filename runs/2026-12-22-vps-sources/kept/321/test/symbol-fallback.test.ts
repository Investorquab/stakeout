import { SOL_MINT } from "@owo/core";
import { describe, expect, it } from "vitest";
import type { CgTrade, CgTransfer } from "../src/coingecko";
import { tradeToSwap, transfersToEvents } from "../src/normalize";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BOT = "BotWa11et22222222222222222222222222222222222";
// A 44-character mint that is not in the token book and carries no symbol anywhere.
const UNKNOWN = "Q7rB3nW9kYtZ2mXpL5vFcH8dJ4sGaE6uT1oNiKyPbR0w";
const SHORT = `${UNKNOWN.slice(0, 4)}…${UNKNOWN.slice(-4)}`;

describe("symbol fallback for mints missing from the token book", () => {
  it("labels an unknown transfer mint with its first four and last four characters", () => {
    expect(UNKNOWN).toHaveLength(44);
    const row: CgTransfer = {
      id: "t-unknown",
      type: "transfer",
      attributes: {
        block_number: 1,
        tx_hash: "sigUnknown",
        direction: "in",
        token_address: UNKNOWN,
        amount_raw: "1000",
        amount: "1",
        block_timestamp: "2026-01-01T00:00:00Z",
        from_address: BOT,
        to_address: MAIN,
        name: null,
        symbol: null,
        decimals: null,
      },
    };
    const [e] = transfersToEvents(MAIN, [row], new Set(), new Map());
    if (e?.kind !== "transfer") throw new Error("expected a transfer");
    expect(e.leg.mint).toBe(UNKNOWN);
    expect(e.leg.symbol).toBe("Q7rB…bR0w");
    expect(e.leg.symbol).toBe(SHORT);
    expect(e.leg.symbol.length).toBeGreaterThan(0);
  });

  it("labels an unknown trade mint the same way on the swap leg", () => {
    const trade: CgTrade = {
      id: "trade-unknown",
      type: "trade",
      attributes: {
        pool_address: "PoolUnknown111111111111111111111111111111",
        block_number: 1,
        block_timestamp: "2026-01-01T00:00:00Z",
        tx_hash: "sigTradeUnknown",
        tx_from_address: MAIN,
        kind: "sell",
        from_token_address: UNKNOWN,
        to_token_address: SOL_MINT,
        from_token_amount: "5",
        to_token_amount: "1",
        price_from_in_usd: "1",
        price_to_in_usd: "5",
      },
    };
    const swap = tradeToSwap(MAIN, trade, new Map());
    expect(swap.sold.symbol).toBe("Q7rB…bR0w");
    expect(swap.sold.symbol.length).toBeGreaterThan(0);
    expect(swap.bought.symbol).toBe("SOL");
  });
});

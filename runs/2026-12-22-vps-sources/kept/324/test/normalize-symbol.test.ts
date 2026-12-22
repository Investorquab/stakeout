import { SOL_MINT } from "@owo/core";
import { describe, expect, it } from "vitest";
import type { CgTrade, CgTransfer } from "../src/coingecko";
import { tradeToSwap, transfersToEvents } from "../src/normalize";

const WALLET = "MainWa11et1111111111111111111111111111111111";
// 44 characters: a distinctive 4-char head, a filler middle, and a distinctive 4-char tail.
const MINT = `Wxyz${"1".repeat(36)}Tail`;
const LABEL = "Wxyz…Tail";

describe("unknown token symbols", () => {
  it("labels a mint absent from the book as first four, ellipsis, last four", () => {
    expect(MINT).toHaveLength(44);
    const trade: CgTrade = {
      id: "t1",
      type: "trade",
      attributes: {
        pool_address: "PoolX",
        block_number: 1,
        block_timestamp: "2026-12-01T00:00:00Z",
        tx_hash: "sig1",
        tx_from_address: WALLET,
        kind: "sell",
        from_token_address: MINT,
        to_token_address: SOL_MINT,
        from_token_amount: "1000",
        to_token_amount: "1",
        price_from_in_usd: null,
        price_to_in_usd: null,
      },
    };
    const swap = tradeToSwap(WALLET, trade, new Map());
    expect(swap.sold.symbol).toBe(LABEL);
    expect(swap.sold.symbol).toHaveLength(9);
    expect(swap.sold.symbol).not.toContain("1111");
  });

  it("labels an unknown transfer token the same way", () => {
    const transfer: CgTransfer = {
      id: "x1",
      type: "transfer",
      attributes: {
        block_number: 1,
        tx_hash: "sigT",
        direction: "in",
        token_address: MINT,
        amount_raw: "5",
        amount: "5",
        block_timestamp: "2026-12-01T00:00:00Z",
        from_address: "Other1111111111111111111111111111111111111111",
        to_address: WALLET,
        name: null,
        symbol: null,
        decimals: null,
      },
    };
    const [event] = transfersToEvents(WALLET, [transfer], new Set(), new Map());
    expect(event?.leg.symbol).toBe(LABEL);
  });
});

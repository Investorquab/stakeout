import { SOL_MINT } from "@owo/core";
import { describe, expect, it } from "vitest";
import type { CgTrade } from "../src/coingecko";
import { tradeToSwap } from "../src/normalize";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const UNKNOWN = "UnknownTok1111111111111111111111111111111111";

describe("trade legs without a USD price", () => {
  it("leaves a leg with a null price and no anomaly unpriced instead of throwing", () => {
    const trade: CgTrade = {
      id: "trade-null-price",
      type: "trade",
      attributes: {
        pool_address: "PoolNull111111111111111111111111111111111",
        block_number: 1,
        block_timestamp: "2026-01-01T00:00:00Z",
        tx_hash: "sigNull",
        tx_from_address: MAIN,
        kind: "sell",
        from_token_address: UNKNOWN,
        to_token_address: SOL_MINT,
        from_token_amount: "1000",
        to_token_amount: "2",
        price_from_in_usd: null,
        price_to_in_usd: "150",
        is_anomalous: false,
      },
    };

    const swap = tradeToSwap(MAIN, trade, new Map());

    expect(swap.sold.price).toEqual({ kind: "missing" });
    expect(swap.sold.usd).toBeNull();
    expect(swap.sold.amount.toString()).toBe("1000");
    // The priced side of the same trade keeps its trade price.
    expect(swap.bought.price).toEqual({ kind: "trade", ref: "trade-null-price" });
    expect(swap.bought.usd?.toString()).toBe("300");
  });
});

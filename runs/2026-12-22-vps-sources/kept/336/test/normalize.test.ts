import { describe, expect, it } from "vitest";
import type { CgTrade } from "../src/coingecko";
import { tradeToSwap } from "../src/normalize";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const POOL = "PoolBonkUsdc111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

function trade(overrides: Partial<CgTrade["attributes"]>): CgTrade {
  return {
    id: "trade-1",
    type: "trade",
    attributes: {
      pool_address: POOL,
      block_number: 1,
      block_timestamp: "2026-01-02T12:00:00Z",
      tx_hash: "sigEmpty",
      tx_from_address: MAIN,
      kind: "sell",
      from_token_address: BONK,
      to_token_address: USDC,
      from_token_amount: "1000000",
      to_token_amount: "40",
      price_from_in_usd: "",
      price_to_in_usd: "1",
      is_anomalous: false,
      ...overrides,
    },
  };
}

describe("trade legs with an empty price", () => {
  it("treats an empty price string as missing, not as a zero price", () => {
    const t = trade({});
    let swap: ReturnType<typeof tradeToSwap> | undefined;
    expect(() => {
      swap = tradeToSwap(MAIN, t, new Map());
    }).not.toThrow();
    expect(swap?.sold.price).toEqual({ kind: "missing" });
    expect(swap?.sold.usd).toBeNull();
    // The other leg has a real price and keeps its trade reference.
    expect(swap?.bought.price).toEqual({ kind: "trade", ref: "trade-1" });
    expect(swap?.bought.usd?.toString()).toBe("40");
  });

  it("keeps the price missing for an empty string even when the trade is not anomalous", () => {
    const swap = tradeToSwap(MAIN, trade({ is_anomalous: false, price_from_in_usd: "" }), new Map());
    expect(swap.sold.price.kind).toBe("missing");
    expect(swap.sold.usd).toBeNull();
  });
});

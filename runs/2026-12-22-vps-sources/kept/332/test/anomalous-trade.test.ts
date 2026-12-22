import { D, SOL_MINT } from "@owo/core";
import { describe, expect, it } from "vitest";
import type { CgTrade } from "../src/coingecko";
import { tradeToSwap } from "../src/normalize";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";

function trade(overrides: Partial<CgTrade["attributes"]>): CgTrade {
  return {
    id: "trade-1",
    type: "trade",
    attributes: {
      pool_address: "PoolX",
      block_number: 1,
      block_timestamp: "2026-01-02T00:00:00Z",
      tx_hash: "sigX",
      tx_from_address: MAIN,
      kind: "sell",
      from_token_address: BONK,
      to_token_address: SOL_MINT,
      from_token_amount: "1000",
      to_token_amount: "2",
      price_from_in_usd: "2.5",
      price_to_in_usd: "2.5",
      is_anomalous: false,
      ...overrides,
    },
  };
}

describe("trade legs for anomalous trades", () => {
  it("prices a normal trade from its reported USD price", () => {
    const s = tradeToSwap(MAIN, trade({}), new Map());
    expect(s.sold.price).toEqual({ kind: "trade", ref: "trade-1" });
    expect(s.sold.usd?.toString()).toBe("2500");
  });

  it("keeps no trade price for an anomalous trade even when a USD price is reported", () => {
    const s = tradeToSwap(MAIN, trade({ is_anomalous: true }), new Map());
    expect(s.sold.price).toEqual({ kind: "missing" });
    expect(s.sold.usd).toBeNull();
    expect(s.bought.price).toEqual({ kind: "missing" });
    expect(s.bought.usd).toBeNull();
  });

  it("marks a normal trade with no USD price as missing without throwing", () => {
    const s = tradeToSwap(
      MAIN,
      trade({ is_anomalous: false, price_from_in_usd: null, price_to_in_usd: null }),
      new Map(),
    );
    expect(s.sold.price).toEqual({ kind: "missing" });
    expect(s.sold.usd).toBeNull();
    expect(s.sold.amount).toEqual(D("1000"));
  });
});

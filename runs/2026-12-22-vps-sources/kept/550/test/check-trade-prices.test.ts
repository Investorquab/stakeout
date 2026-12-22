import { type ChainEvent, D, SOL_MINT, type SwapEvent } from "@owo/core";
import { describe, expect, it, vi } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const MINUTE = 1767348000;

/** A stub CoinGecko whose minute candle always covers the price 1.05 (range 0.9 to 1.1). */
function stubCg() {
  const poolMinuteCandles = vi.fn(async () => ({
    data: { attributes: { ohlcv_list: [[MINUTE, 1, 1.1, 0.9, 1, 100]] } },
  }));
  return { cg: { poolMinuteCandles } as unknown as CoinGecko, poolMinuteCandles };
}

function swap(id: string, overrides: Partial<SwapEvent> = {}, sold: Partial<SwapEvent["sold"]> = {}): SwapEvent {
  return {
    kind: "swap",
    id,
    sig: id,
    wallet: MAIN,
    time: MINUTE + 20,
    pool: "PoolX",
    sold: {
      mint: BONK,
      symbol: "BONK",
      amount: D(10),
      usd: D("10.5"),
      price: { kind: "trade", ref: id },
      ...sold,
    },
    bought: {
      mint: SOL_MINT,
      symbol: "SOL",
      amount: D(1),
      usd: D("10.5"),
      price: { kind: "trade", ref: id },
    },
    ...overrides,
  } as SwapEvent;
}

function transfer(id: string): ChainEvent {
  return {
    kind: "transfer",
    id,
    wallet: MAIN,
    time: MINUTE + 20,
    sig: id,
    direction: "out",
    counterparty: "BotWa11et22222222222222222222222222222222222",
    leg: {
      mint: SOL_MINT,
      symbol: "SOL",
      amount: D(1),
      usd: null,
      price: { kind: "missing" },
    },
  } as ChainEvent;
}

function checkedIds(out: ChainEvent[]): string[] {
  return out.flatMap((e) => (e.kind === "swap" && e.priceCheck ? [e.id] : []));
}

describe("checkTradePrices eligibility", () => {
  it("checks only the swap that is eligible, and asks CoinGecko only about it", async () => {
    const { cg, poolMinuteCandles } = stubCg();
    const events: ChainEvent[] = [
      transfer("move"),
      swap("noPool", { pool: undefined }),
      swap("notTrade", {}, { price: { kind: "missing" } }),
      swap("noUsd", {}, { usd: null }),
      swap("zeroAmount", {}, { amount: D(0) }),
      swap("eligible"),
    ];

    const out = await checkTradePrices(cg, "solana", events);

    expect(checkedIds(out)).toEqual(["eligible"]);
    const eligible = out.find((e) => e.id === "eligible");
    expect(eligible?.kind === "swap" && eligible.priceCheck?.inside).toBe(true);
    expect(poolMinuteCandles).toHaveBeenCalledTimes(1);
    expect(poolMinuteCandles).toHaveBeenCalledWith(
      "solana",
      "PoolX",
      expect.objectContaining({ token: BONK, includeEmpty: false }),
    );
  });

  it("spreads the max checks evenly over the eligible swaps", async () => {
    const { cg, poolMinuteCandles } = stubCg();
    const events: ChainEvent[] = [
      swap("e0"),
      swap("ineligible", {}, { price: { kind: "missing" } }),
      swap("e1"),
      swap("e2"),
      swap("e3"),
    ];

    const out = await checkTradePrices(cg, "solana", events, 2);

    // Four eligible swaps with max 2: step 2, so the first and third are checked.
    expect(checkedIds(out)).toEqual(["e0", "e2"]);
    expect(poolMinuteCandles).toHaveBeenCalledTimes(2);
  });
});

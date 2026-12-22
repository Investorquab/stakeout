import { type ChainEvent, D, SOL_MINT, type SwapEvent } from "@owo/core";
import { describe, expect, it } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const BASE = 1767348000; // a whole minute

function swap(i: number): SwapEvent {
  const minute = BASE + i * 120;
  return {
    kind: "swap",
    id: `s${i}`,
    sig: `s${i}`,
    wallet: MAIN,
    time: minute + 20,
    pool: "PoolX",
    sold: {
      mint: BONK,
      symbol: "BONK",
      amount: D(10),
      usd: D(10),
      price: { kind: "trade", ref: `s${i}` },
    },
    bought: {
      mint: SOL_MINT,
      symbol: "SOL",
      amount: D(1),
      usd: D(10),
      price: { kind: "trade", ref: `s${i}` },
    },
  };
}

describe("checkTradePrices sampling", () => {
  it("spreads the max checks evenly over 30 eligible swaps, not the first max", async () => {
    const calls: { beforeTimestamp: number }[] = [];
    const cg = {
      poolMinuteCandles: async (_network: string, _pool: string, opts: { beforeTimestamp: number }) => {
        calls.push({ beforeTimestamp: opts.beforeTimestamp });
        // A matching candle for the minute the check asks for (beforeTimestamp = minute + 60).
        const minute = opts.beforeTimestamp - 60;
        return { data: { attributes: { ohlcv_list: [[minute, 1, 1.1, 0.9, 1, 100]] } } };
      },
    } as unknown as CoinGecko;

    const events: ChainEvent[] = Array.from({ length: 30 }, (_, i) => swap(i));
    const out = await checkTradePrices(cg, "solana", events, 12);

    expect(out).toHaveLength(30);
    // step = floor(30 / 12) = 2, so the checked swaps are the even indices 0..22.
    const checked = out.flatMap((e, i) => (e.kind === "swap" && e.priceCheck ? [i] : []));
    expect(checked).toEqual(Array.from({ length: 12 }, (_, k) => k * 2));
    for (const i of [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 24, 25, 26, 27, 28, 29]) {
      const e = out[i];
      expect(e?.kind === "swap" && e.priceCheck).toBeFalsy();
    }
    expect(calls).toHaveLength(12);
    expect(new Set(calls.map((c) => c.beforeTimestamp)).size).toBe(12);
  });
});

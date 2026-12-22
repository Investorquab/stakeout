import { D, type SwapEvent } from "@owo/core";
import { describe, expect, it } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { fillSwapPrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

/** A CoinGecko stand-in that records every market or candle call and answers nothing useful. */
function recordingClient() {
  const calls: string[] = [];
  const cg = {
    poolMinuteCandles: async (...args: unknown[]) => {
      calls.push(`poolMinuteCandles:${JSON.stringify(args)}`);
      return { data: { attributes: { ohlcv_list: [] } } };
    },
    tokenPools: async (...args: unknown[]) => {
      calls.push(`tokenPools:${JSON.stringify(args)}`);
      return [];
    },
  };
  return { cg: cg as unknown as CoinGecko, calls };
}

describe("fillSwapPrices leaves swaps alone when nothing needs pricing", () => {
  it("returns a swap with no pool, and a swap with both USD values set, unchanged without market calls", async () => {
    const poolless: SwapEvent = {
      kind: "swap",
      id: "poolless",
      sig: "poolless",
      wallet: MAIN,
      time: 1767348030,
      sold: {
        mint: BONK,
        symbol: "BONK",
        amount: D(1_000_000),
        usd: null,
        price: { kind: "missing" },
      },
      bought: {
        mint: USDC,
        symbol: "USDC",
        amount: D(40),
        usd: null,
        price: { kind: "missing" },
      },
    } as SwapEvent;
    const priced: SwapEvent = {
      kind: "swap",
      id: "priced",
      sig: "priced",
      wallet: MAIN,
      time: 1767348030,
      pool: "PoolBonkUsdc111111111111111111111111111111",
      sold: {
        mint: BONK,
        symbol: "BONK",
        amount: D(1_000_000),
        usd: D(40),
        price: { kind: "trade", ref: "priced" },
      },
      bought: {
        mint: USDC,
        symbol: "USDC",
        amount: D(40),
        usd: D(40),
        price: { kind: "trade", ref: "priced" },
      },
    };
    const { cg, calls } = recordingClient();

    const out = await fillSwapPrices(cg, "solana", [poolless, priced]);

    expect(out).toHaveLength(2);
    expect(out[0]).toBe(poolless);
    expect(out[1]).toBe(priced);
    expect(out[0]).toEqual(poolless);
    expect(out[1]).toEqual(priced);
    expect(calls).toEqual([]);
  });
});

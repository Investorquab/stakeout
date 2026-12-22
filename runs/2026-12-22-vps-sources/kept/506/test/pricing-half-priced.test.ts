import { D, SOL_MINT, type SwapEvent } from "@owo/core";
import { describe, expect, it } from "vitest";
import type { Candle, CoinGecko } from "../src/coingecko";
import { fillSwapPrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const POOL = "PoolHalf1111111111111111111111111111111111";
const minute = 1767348000;

/** A stand-in CoinGecko whose pool minute candle closes at `close` for any token. */
function stubCoinGecko(close: number, calls: string[]): CoinGecko {
  const list: Candle[] = [[minute, 1, 1, 1, close, 100]];
  const cg = {
    poolMinuteCandles: async (_network: string, _pool: string, opts: { token: string }) => {
      calls.push(opts.token);
      return { data: { attributes: { ohlcv_list: list } } };
    },
    tokenPools: async () => {
      throw new Error("no market lookup expected when a candle exists");
    },
  };
  return cg as unknown as CoinGecko;
}

const priced = (mint: string, symbol: string, amount: number, usd: number, ref: string) => ({
  mint,
  symbol,
  amount: D(amount),
  usd: D(usd),
  price: { kind: "trade" as const, ref },
});

const unpriced = (mint: string, symbol: string, amount: number) => ({
  mint,
  symbol,
  amount: D(amount),
  usd: null,
  price: { kind: "missing" as const },
});

const swap = (sold: SwapEvent["sold"], bought: SwapEvent["bought"]): SwapEvent => ({
  kind: "swap",
  id: "half",
  sig: "half",
  wallet: MAIN,
  time: minute + 20,
  pool: POOL,
  sold,
  bought,
});

describe("filling a swap where only one leg has a trade price", () => {
  it("prices the unpriced bought leg from the pool candle and keeps the priced sold leg", async () => {
    const calls: string[] = [];
    const s = swap(priced(BONK, "BONK", 4, 100, "t1"), unpriced(SOL_MINT, "SOL", 2));
    const [out] = await fillSwapPrices(stubCoinGecko(3, calls), "solana", [s]);

    expect(out?.sold).toEqual(s.sold);
    expect(out?.bought.usd?.toString()).toBe("6");
    expect(out?.bought.price).toEqual({ kind: "candle", pool: POOL, minute });
    expect(calls).toEqual([SOL_MINT]);
  });

  it("prices the unpriced sold leg from the pool candle and keeps the priced bought leg", async () => {
    const calls: string[] = [];
    const s = swap(unpriced(BONK, "BONK", 5), priced(SOL_MINT, "SOL", 1, 150, "t2"));
    const [out] = await fillSwapPrices(stubCoinGecko(4, calls), "solana", [s]);

    expect(out?.bought).toEqual(s.bought);
    expect(out?.sold.usd?.toString()).toBe("20");
    expect(out?.sold.price).toEqual({ kind: "candle", pool: POOL, minute });
    expect(calls).toEqual([BONK]);
  });

  it("returns a swap with both legs priced unchanged and makes no candle call", async () => {
    const calls: string[] = [];
    const s = swap(priced(BONK, "BONK", 4, 100, "t1"), priced(SOL_MINT, "SOL", 1, 150, "t2"));
    const [out] = await fillSwapPrices(stubCoinGecko(3, calls), "solana", [s]);

    expect(out).toBe(s);
    expect(calls).toEqual([]);
  });
});

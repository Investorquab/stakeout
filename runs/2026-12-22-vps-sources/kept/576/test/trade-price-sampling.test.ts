import { D, SOL_MINT, type SwapEvent } from "@owo/core";
import { describe, expect, it } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";

/** A qualifying swap: trade-priced, with a pool, at $1 per BONK, in its own minute. */
function swap(i: number): SwapEvent {
  const minute = 1767348000 + i * 3600;
  return {
    kind: "swap",
    id: `s${i}`,
    sig: `s${i}`,
    wallet: MAIN,
    time: minute + 20,
    pool: `Pool${i}`,
    sold: {
      mint: BONK,
      symbol: "BONK",
      amount: D(10),
      usd: D(10),
      price: { kind: "trade" as const, ref: `s${i}` },
    },
    bought: {
      mint: SOL_MINT,
      symbol: "SOL",
      amount: D(1),
      usd: D(10),
      price: { kind: "trade" as const, ref: `s${i}` },
    },
  };
}

/** A stand-in CoinGecko whose every minute candle brackets the $1 trade price. */
function fakeCg(pools: string[]): CoinGecko {
  return {
    poolMinuteCandles: async (_network: string, pool: string, opts: { beforeTimestamp: number }) => {
      pools.push(pool);
      const minute = opts.beforeTimestamp - 60;
      return { data: { attributes: { ohlcv_list: [[minute, 1, 1.1, 0.9, 1, 100]] } } };
    },
  } as unknown as CoinGecko;
}

describe("checkTradePrices sampling", () => {
  it("spreads the max checks evenly over the candidates, not the first ones", async () => {
    const pools: string[] = [];
    const events = [0, 1, 2, 3].map(swap);
    const out = await checkTradePrices(fakeCg(pools), "solana", events, 2);

    const checked = out.map((e) => e.kind === "swap" && e.priceCheck !== undefined);
    // step = floor(4 / 2) = 2, so candidates at indices 0 and 2 are checked.
    expect(checked).toEqual([true, false, true, false]);
    // Exactly `max` events carry a priceCheck.
    expect(checked.filter(Boolean)).toHaveLength(2);
    expect(pools).toEqual(["Pool0", "Pool2"]);
  });
});

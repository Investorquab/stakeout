import { D, SOL_MINT, type SwapEvent } from "@owo/core";
import { describe, expect, it, vi } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { fillSwapPrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";

const swap = (id: string, pool: string | undefined, soldUsd: string | null, boughtUsd: string | null): SwapEvent =>
  ({
    kind: "swap",
    id,
    sig: id,
    wallet: MAIN,
    time: 1767348030,
    pool,
    sold: {
      mint: BONK,
      symbol: "BONK",
      amount: D(10),
      usd: soldUsd === null ? null : D(soldUsd),
      price: soldUsd === null ? { kind: "missing" } : { kind: "trade", ref: id },
    },
    bought: {
      mint: SOL_MINT,
      symbol: "SOL",
      amount: D(1),
      usd: boughtUsd === null ? null : D(boughtUsd),
      price: boughtUsd === null ? { kind: "missing" } : { kind: "trade", ref: id },
    },
  }) as SwapEvent;

describe("fillSwapPrices passes through swaps that need no pricing", () => {
  it("returns the same objects untouched and never calls CoinGecko for them", async () => {
    const cg = new CoinGecko({ apiKey: "k", plan: "pro" });
    const candles = vi
      .spyOn(cg, "poolMinuteCandles")
      .mockResolvedValue({ data: { attributes: { ohlcv_list: [] } } } as never);
    const pools = vi.spyOn(cg, "tokenPools").mockResolvedValue([]);

    const priced = swap("priced", "PoolBonkUsdc111111111111111111111111111111", "10", "10");
    // No pool: nothing to price from, so it must be passed through as well.
    const noPool = swap("nopool", undefined, null, null);
    const input = [priced, noPool];

    const out = await fillSwapPrices(cg, "solana", input);

    expect(candles).not.toHaveBeenCalled();
    expect(pools).not.toHaveBeenCalled();
    expect(out).toHaveLength(2);
    expect(out[0]).toBe(priced);
    expect(out[1]).toBe(noPool);
  });

  it("still prices a swap that has a pool and a missing leg (guards the spy)", async () => {
    const cg = new CoinGecko({ apiKey: "k", plan: "pro" });
    const candles = vi.spyOn(cg, "poolMinuteCandles").mockResolvedValue({
      data: { attributes: { ohlcv_list: [[1767348000, 1, 1, 1, 2, 1]] } },
    } as never);
    vi.spyOn(cg, "tokenPools").mockResolvedValue([]);

    const half = swap("half", "PoolUsdc", "10", null);
    const [out] = await fillSwapPrices(cg, "solana", [half]);

    expect(candles).toHaveBeenCalled();
    expect(out).not.toBe(half);
    expect(out?.kind === "swap" && out.bought.usd?.toString()).toBe("2");
  });
});

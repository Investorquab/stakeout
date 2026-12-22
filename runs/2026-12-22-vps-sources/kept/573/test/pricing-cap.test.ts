import { D, SOL_MINT } from "@owo/core";
import { describe, expect, it, vi } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const minute = 1767348000;

/** A fake CoinGecko whose minute candle always brackets the trade price of 1. */
function fakeCg() {
  const poolMinuteCandles = vi.fn(async () => ({
    data: { attributes: { ohlcv_list: [[minute, 1, 1.1, 0.9, 1, 100]] } },
  }));
  return { cg: { poolMinuteCandles } as unknown as CoinGecko, poolMinuteCandles };
}

function swap(id: string) {
  return {
    kind: "swap" as const,
    id,
    sig: id,
    wallet: MAIN,
    time: minute + 20,
    pool: "PoolX",
    sold: {
      mint: BONK,
      symbol: "BONK",
      amount: D(10),
      usd: D(10),
      price: { kind: "trade" as const, ref: id },
    },
    bought: {
      mint: SOL_MINT,
      symbol: "SOL",
      amount: D(1),
      usd: D(10),
      price: { kind: "trade" as const, ref: id },
    },
  };
}

describe("checkTradePrices caps the number of checks at max", () => {
  it("checks at most 12 swaps by default when there are 13 eligible swaps", async () => {
    const { cg, poolMinuteCandles } = fakeCg();
    const events = Array.from({ length: 13 }, (_, i) => swap(`s${i}`));
    const out = await checkTradePrices(cg, "solana", events);
    expect(poolMinuteCandles).toHaveBeenCalledTimes(12);
    const checked = out.filter((e) => e.kind === "swap" && e.priceCheck !== undefined);
    expect(checked.length).toBeLessThanOrEqual(12);
    expect(checked).toHaveLength(12);
  });

  it("checks exactly max swaps when a small max is passed with more candidates", async () => {
    const { cg, poolMinuteCandles } = fakeCg();
    const events = Array.from({ length: 4 }, (_, i) => swap(`t${i}`));
    const out = await checkTradePrices(cg, "solana", events, 3);
    expect(poolMinuteCandles).toHaveBeenCalledTimes(3);
    const checked = out.filter((e) => e.kind === "swap" && e.priceCheck !== undefined);
    expect(checked.length).toBeLessThanOrEqual(3);
    expect(checked).toHaveLength(3);
  });
});

import { D, SOL_MINT } from "@owo/core";
import { describe, expect, it } from "vitest";
import type { Candle, CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const MINUTE = 1767348000;

function swapAt(time: number, usd: string) {
  return {
    kind: "swap" as const,
    id: "s1",
    sig: "s1",
    wallet: MAIN,
    time,
    pool: "PoolX",
    sold: {
      mint: BONK,
      symbol: "BONK",
      amount: D(10),
      usd: D(usd),
      price: { kind: "trade" as const, ref: "s1" },
    },
    bought: {
      mint: SOL_MINT,
      symbol: "SOL",
      amount: D(1),
      usd: D(usd),
      price: { kind: "trade" as const, ref: "s1" },
    },
  };
}

function cgReturning(candles: Candle[]): CoinGecko {
  return {
    poolMinuteCandles: async () => ({ data: { attributes: { ohlcv_list: candles } } }),
  } as unknown as CoinGecko;
}

describe("trade price check uses the candle of the trade's own minute", () => {
  it("takes minute, low, high and inside from the target minute, not another candle returned first", async () => {
    const candles: Candle[] = [
      [MINUTE - 60, 2, 2.5, 1.5, 2, 50],
      [MINUTE, 1, 1.1, 0.9, 1, 100],
    ];
    // 10.5 / 10 = 1.05 per unit: inside the target minute's 0.9-1.1 range, outside 1.5-2.5.
    const out = await checkTradePrices(cgReturning(candles), "solana", [swapAt(MINUTE + 20, "10.5")]);
    const e = out[0];
    expect(e?.kind === "swap" ? e.priceCheck : undefined).toEqual({
      minute: MINUTE,
      price: "1.05",
      low: "0.9",
      high: "1.1",
      inside: true,
    });
  });

  it("sets no priceCheck when only a different minute is returned", async () => {
    const candles: Candle[] = [[MINUTE - 60, 1, 1.1, 0.9, 1, 100]];
    const out = await checkTradePrices(cgReturning(candles), "solana", [swapAt(MINUTE + 20, "10.5")]);
    const e = out[0];
    expect(e?.kind === "swap" ? e.priceCheck : "unexpected").toBeUndefined();
  });
});

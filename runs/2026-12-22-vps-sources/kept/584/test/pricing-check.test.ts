import { D, SOL_MINT } from "@owo/core";
import { describe, expect, it, vi } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";

describe("trade price check against the pool's minute candle", () => {
  it("asks the pool's minute candle for the minute after the trade, with the sold token", async () => {
    const minute = 1767348000;
    const poolMinuteCandles = vi.fn(async () => ({
      data: { attributes: { ohlcv_list: [[minute, 1, 1.1, 0.9, 1, 100]] as [number, number, number, number, number, number][] } },
    }));
    const cg = { poolMinuteCandles } as unknown as CoinGecko;
    const swap = {
      kind: "swap" as const,
      id: "in",
      sig: "in",
      wallet: MAIN,
      time: minute + 20,
      pool: "PoolX",
      sold: {
        mint: BONK,
        symbol: "BONK",
        amount: D(10),
        usd: D("10.5"),
        price: { kind: "trade" as const, ref: "in" },
      },
      bought: {
        mint: SOL_MINT,
        symbol: "SOL",
        amount: D(1),
        usd: D("10.5"),
        price: { kind: "trade" as const, ref: "in" },
      },
    };

    const out = await checkTradePrices(cg, "solana", [swap]);

    expect(poolMinuteCandles).toHaveBeenCalledTimes(1);
    expect(poolMinuteCandles).toHaveBeenCalledWith("solana", "PoolX", {
      beforeTimestamp: minute + 60,
      limit: 2,
      token: BONK,
      includeEmpty: false,
    });
    const checked = out[0];
    expect(checked?.kind === "swap" ? checked.priceCheck?.inside : undefined).toBe(true);
  });
});

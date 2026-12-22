import { D, SOL_MINT } from "@owo/core";
import { describe, expect, it } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { fillSwapPrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const minute = 1767348000;

describe("fillSwapPrices leaves a known bought leg alone", () => {
  it("keeps the bought leg's own price and never asks for its candle", async () => {
    const tokensAsked: string[] = [];
    const cg = {
      poolMinuteCandles: async (_network: string, _pool: string, opts: { token: string }) => {
        tokensAsked.push(opts.token);
        return { data: { attributes: { ohlcv_list: [[minute, 1, 1, 1, 7, 100]] } } };
      },
      tokenPools: async () => [],
    } as unknown as CoinGecko;

    const swap = {
      kind: "swap" as const,
      id: "known-bought",
      sig: "known-bought",
      wallet: MAIN,
      time: minute + 20,
      pool: "PoolX",
      sold: {
        mint: BONK,
        symbol: "BONK",
        amount: D(10),
        usd: null,
        price: { kind: "missing" as const },
      },
      bought: {
        mint: SOL_MINT,
        symbol: "SOL",
        amount: D(1),
        usd: D(50),
        price: { kind: "trade" as const, ref: "known-bought" },
      },
    };

    const [out] = await fillSwapPrices(cg, "solana", [swap]);
    expect(out?.kind).toBe("swap");
    if (out?.kind !== "swap") throw new Error("expected a swap");
    // The sold leg is priced from the candle: 10 BONK at a close of $7.
    expect(out.sold.usd?.toString()).toBe("70");
    // The bought leg already had a dollar value and must keep it unchanged.
    expect(out.bought.usd?.toString()).toBe("50");
    expect(out.bought.price).toEqual({ kind: "trade", ref: "known-bought" });
    // Only the sold token was looked up; no candle request for the bought token.
    expect(tokensAsked).toEqual([BONK]);
  });
});

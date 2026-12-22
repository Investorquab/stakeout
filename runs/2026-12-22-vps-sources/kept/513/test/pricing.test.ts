import { D, SOL_MINT, type SwapEvent } from "@owo/core";
import { describe, expect, it } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { fillSwapPrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const POOL = "PoolBonkUsdc111111111111111111111111111111";
const minute = 1767348000;

/** A fake CoinGecko whose candle lookups always answer with a different close, recording each token asked for. */
function fakeCoinGecko() {
  const tokens: string[] = [];
  const cg = {
    poolMinuteCandles: async (_network: string, _pool: string, opts: { token: string }) => {
      tokens.push(opts.token);
      return { data: { attributes: { ohlcv_list: [[minute, 1, 1, 1, 0.7, 10]] } } };
    },
    tokenPools: async () => {
      throw new Error("no market lookup expected");
    },
  };
  return { cg: cg as unknown as CoinGecko, tokens };
}

function swap(): SwapEvent {
  return {
    kind: "swap",
    id: "sigX",
    sig: "sigX",
    wallet: MAIN,
    time: minute + 20,
    pool: POOL,
    sold: {
      mint: BONK,
      symbol: "BONK",
      amount: D(10),
      usd: D(5),
      price: { kind: "trade", ref: "sigX" },
    },
    bought: {
      mint: SOL_MINT,
      symbol: "SOL",
      amount: D(1),
      usd: null,
      price: { kind: "missing" },
    },
  } as SwapEvent;
}

describe("fillSwapPrices keeps a sold leg that already has a USD value", () => {
  it("leaves sold.usd at 5.0 and never asks the candle for the sold token", async () => {
    const { cg, tokens } = fakeCoinGecko();
    const [out] = await fillSwapPrices(cg, "solana", [swap()]);
    expect(out?.kind).toBe("swap");
    if (out?.kind !== "swap") throw new Error("expected a swap");
    expect(out.sold.usd?.toString()).toBe("5");
    expect(out.sold.price).toEqual({ kind: "trade", ref: "sigX" });
    expect(tokens).not.toContain(BONK);
    expect(tokens).toEqual([SOL_MINT]);
    // The unpriced bought leg is still priced from the candle.
    expect(out.bought.usd?.toString()).toBe("0.7");
  });
});

import { D, SOL_MINT } from "@owo/core";
import { describe, expect, it } from "vitest";
import type { Candle, CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const POOL = "PoolX";

describe("checkTradePrices candle window", () => {
  it("asks for candles before the end of the trade's minute and matches the trade's own candle", async () => {
    const minute = 1767348000;
    const calls: Array<{ pool: string; opts: Record<string, unknown> }> = [];
    // Honours beforeTimestamp: only candles strictly older than it are returned.
    const cg = {
      poolMinuteCandles: async (_network: string, pool: string, opts: Record<string, unknown>) => {
        calls.push({ pool, opts });
        const before = opts.beforeTimestamp as number;
        const all: Candle[] = [[minute, 1, 1.1, 0.9, 1, 100]];
        return { data: { attributes: { ohlcv_list: all.filter((c) => c[0] < before) } } };
      },
    } as unknown as CoinGecko;

    const time = minute + 20;
    const swap = {
      kind: "swap" as const,
      id: "in",
      sig: "in",
      wallet: MAIN,
      time,
      pool: POOL,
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

    expect(calls).toHaveLength(1);
    expect(calls[0]?.pool).toBe(POOL);
    expect(calls[0]?.opts).toEqual({
      beforeTimestamp: minute + 60,
      limit: 2,
      token: BONK,
      includeEmpty: false,
    });
    const check = out[0]?.kind === "swap" ? out[0].priceCheck : undefined;
    expect(check?.minute).toBe(minute);
    expect(check?.inside).toBe(true);
  });
});

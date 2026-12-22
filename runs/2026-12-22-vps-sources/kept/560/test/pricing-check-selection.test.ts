import { D, SOL_MINT } from "@owo/core";
import { describe, expect, it } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const minute = 1767348000;

function swap(id: string, pool: string | undefined, usd: string) {
  return {
    kind: "swap" as const,
    id,
    sig: id,
    wallet: MAIN,
    time: minute + 20,
    pool,
    sold: {
      mint: BONK,
      symbol: "BONK",
      amount: D(10),
      usd: D(usd),
      price: { kind: "trade" as const, ref: id },
    },
    bought: {
      mint: SOL_MINT,
      symbol: "SOL",
      amount: D(1),
      usd: D(usd),
      price: { kind: "trade" as const, ref: id },
    },
  };
}

describe("checkTradePrices selection", () => {
  it("skips a swap with no pool and checks the next checkable swap with max=1", async () => {
    const calls: Array<{ pool: string | undefined }> = [];
    const cg = {
      poolMinuteCandles: async (_network: string, pool: string | undefined) => {
        calls.push({ pool });
        return { data: { attributes: { ohlcv_list: [[minute, 1, 1.1, 0.9, 1, 100]] } } };
      },
    } as unknown as CoinGecko;

    const noPool = swap("nopool", undefined, "10");
    const checkable = swap("checkable", "PoolX", "10.5");
    const out = await checkTradePrices(cg, "solana", [noPool, checkable], 1);

    // Every candle request names a real pool; the poolless swap is never sent to CoinGecko.
    expect(calls.length).toBeGreaterThan(0);
    expect(calls.every((c) => c.pool === "PoolX")).toBe(true);

    const byId = new Map(out.map((e) => [e.id, e]));
    const checked = byId.get("checkable");
    if (checked?.kind !== "swap") throw new Error("expected a swap");
    expect(checked.priceCheck?.inside).toBe(true);
    expect(checked.priceCheck?.minute).toBe(minute);

    const skipped = byId.get("nopool");
    if (skipped?.kind !== "swap") throw new Error("expected a swap");
    expect(skipped.priceCheck).toBeUndefined();
  });
});

import { D, SOL_MINT } from "@owo/core";
import { describe, expect, it, vi } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const minute = 1767348000;

function swap(id: string, soldKind: "trade" | "missing") {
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
      price: soldKind === "trade" ? { kind: "trade" as const, ref: id } : { kind: "missing" as const },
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

describe("checkTradePrices only checks swaps priced from their trade", () => {
  it("skips a swap whose sold leg is not trade-priced and still checks the trade swap", async () => {
    const candles: [number, number, number, number, number, number][] = [[minute, 1, 1.1, 0.9, 1, 100]];
    const poolMinuteCandles = vi.fn(async (..._args: unknown[]) => ({
      data: { attributes: { ohlcv_list: candles } },
    }));
    const cg = { poolMinuteCandles } as unknown as CoinGecko;
    const tradeSwap = swap("trade", "trade");
    const otherSwap = swap("other", "missing");

    const out = await checkTradePrices(cg, "solana", [otherSwap, tradeSwap]);

    const byId = new Map(out.map((e) => [e.id, e]));
    const checked = byId.get("trade");
    const unchecked = byId.get("other");
    expect(checked?.kind === "swap" && checked.priceCheck?.inside).toBe(true);
    expect(unchecked?.kind === "swap" && unchecked.priceCheck).toBeFalsy();
    // Only the trade-priced swap reaches the candle API; the other is never fetched.
    expect(poolMinuteCandles).toHaveBeenCalledTimes(1);
    expect(poolMinuteCandles.mock.calls[0]?.[2]).toMatchObject({ token: BONK });
  });
});

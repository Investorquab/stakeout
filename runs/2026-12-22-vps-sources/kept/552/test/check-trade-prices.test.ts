import { type ChainEvent, D, SOL_MINT } from "@owo/core";
import { describe, expect, it, vi } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const minute = 1767348000;

type Swap = Extract<ChainEvent, { kind: "swap" }>;

const leg = (mint: string, symbol: string, amount: string, usd: string | null, kind = "trade") =>
  ({
    mint,
    symbol,
    amount: D(amount),
    usd: usd === null ? null : D(usd),
    price: kind === "trade" ? { kind: "trade" as const, ref: "r" } : { kind: "missing" as const },
  }) as Swap["sold"];

const swap = (id: string, over: Partial<Swap> = {}, soldOver: Partial<Swap["sold"]> = {}): Swap =>
  ({
    kind: "swap",
    id,
    sig: id,
    wallet: MAIN,
    time: minute + 20,
    pool: "PoolX",
    ...over,
    sold: { ...leg(BONK, "BONK", "10", "10.5"), ...soldOver },
    bought: leg(SOL_MINT, "SOL", "1", "10.5"),
  }) as Swap;

const transfer = {
  kind: "transfer" as const,
  id: "xfer",
  sig: "xfer",
  wallet: MAIN,
  time: minute + 20,
  direction: "out" as const,
  counterparty: "Other",
  leg: leg(BONK, "BONK", "1", "1"),
};

describe("checkTradePrices selection", () => {
  it("checks only the qualifying swap and leaves every excluded event without a priceCheck", async () => {
    const poolMinuteCandles = vi.fn(async (_network: string, _pool: string, _opts: unknown) => ({
      data: { attributes: { ohlcv_list: [[minute, 1, 1.1, 0.9, 1, 100] as [number, number, number, number, number, number]] } },
    }));
    const cg = { poolMinuteCandles } as unknown as CoinGecko;

    const qualifying = swap("good");
    const events: ChainEvent[] = [
      transfer,
      swap("nopool", { pool: undefined }),
      swap("kindnotrade", {}, { price: { kind: "missing" } as Swap["sold"]["price"] }),
      swap("nousd", {}, { usd: null }),
      swap("zeroamount", {}, { amount: D(0) }),
      qualifying,
    ];

    const out = await checkTradePrices(cg, "solana", events);

    // Only the qualifying swap is priced against its pool's candle.
    expect(poolMinuteCandles).toHaveBeenCalledTimes(1);
    expect(poolMinuteCandles.mock.calls[0]?.[1]).toBe("PoolX");

    // Excluded events carry no priceCheck property at all.
    for (const e of out) {
      if (e.id === "good") continue;
      expect(e).not.toHaveProperty("priceCheck");
    }

    // The qualifying swap's check is unchanged: 10.5 / 10 = 1.05, inside 0.9..1.1.
    const checked = out.find((e) => e.id === "good");
    expect(checked).toMatchObject({
      priceCheck: { minute, price: "1.05", low: "0.9", high: "1.1", inside: true },
    });
    expect(out).toHaveLength(events.length);
  });
});

import { type ChainEvent, D, type Decimal, SOL_MINT, type SwapEvent } from "@owo/core";
import { describe, expect, it, vi } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const POOL = "PoolX";
const MINUTE = 1767348000;

/** A CoinGecko stand-in whose only used method returns one candle that every trade check would sit inside. */
function candleCg() {
  const poolMinuteCandles = vi.fn(async () => ({
    data: { attributes: { ohlcv_list: [[MINUTE, 1, 1.1, 0.9, 1, 100]] } },
  }));
  return { cg: { poolMinuteCandles } as unknown as CoinGecko, poolMinuteCandles };
}

function swap(id: string, opts: { price: "trade" | "missing"; usd: string | null }): SwapEvent {
  const usd: Decimal | null = opts.usd === null ? null : D(opts.usd);
  const price = opts.price === "trade" ? { kind: "trade" as const, ref: id } : { kind: "missing" as const };
  return {
    kind: "swap",
    id,
    sig: id,
    wallet: MAIN,
    time: MINUTE + 20,
    pool: POOL,
    sold: { mint: BONK, symbol: "BONK", amount: D(10), usd, price },
    bought: { mint: SOL_MINT, symbol: "SOL", amount: D(1), usd, price },
  };
}

const transfer: ChainEvent = {
  kind: "transfer",
  id: "sigT:sol:0",
  wallet: MAIN,
  time: MINUTE + 20,
  sig: "sigT",
  direction: "out",
  counterparty: "BotWa11et22222222222222222222222222222222222",
  leg: { mint: SOL_MINT, symbol: "SOL", amount: D(1), usd: null, price: { kind: "missing" } },
};

describe("checkTradePrices candidate selection", () => {
  it("checks only swaps with a pool and a usable trade price, never calling the candle API for others", async () => {
    const { cg, poolMinuteCandles } = candleCg();
    const events: ChainEvent[] = [
      transfer,
      swap("ok", { price: "trade", usd: "10.5" }),
      swap("not-trade", { price: "missing", usd: "10.5" }),
      swap("no-usd", { price: "trade", usd: null }),
    ];

    const out = await checkTradePrices(cg, "solana", events);

    expect(out).toHaveLength(events.length);
    expect(out.map((e) => e.id)).toEqual(events.map((e) => e.id));
    const checked = out.map((e) => (e.kind === "swap" ? e.priceCheck : undefined));
    expect(checked[1]?.inside).toBe(true);
    expect(checked[2]).toBeUndefined();
    expect(checked[3]).toBeUndefined();
    expect(out[0]).toBe(transfer);
    expect(poolMinuteCandles).toHaveBeenCalledTimes(1);
    expect(poolMinuteCandles.mock.calls[0]?.[1]).toBe(POOL);
  });

  it("returns normally when the input holds only a non-swap event and a swap that is not trade-priced", async () => {
    const { cg, poolMinuteCandles } = candleCg();
    const events: ChainEvent[] = [transfer, swap("not-trade", { price: "missing", usd: "10.5" })];

    const out = await checkTradePrices(cg, "solana", events);

    expect(out).toEqual(events);
    expect(poolMinuteCandles).not.toHaveBeenCalled();
  });
});

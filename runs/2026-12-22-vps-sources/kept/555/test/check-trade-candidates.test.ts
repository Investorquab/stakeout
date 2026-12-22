import { type ChainEvent, D, SOL_MINT } from "@owo/core";
import { describe, expect, it } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const minute = 1767348000;

describe("checkTradePrices candidate selection", () => {
  it("checks only the valid priced swap, never throws on other events, and never queries their pools", async () => {
    const calls: unknown[][] = [];
    const cg = {
      poolMinuteCandles: async (...args: unknown[]) => {
        calls.push(args);
        return { data: { attributes: { ohlcv_list: [[minute, 1, 1.1, 0.9, 1, 100]] } } };
      },
    } as unknown as CoinGecko;

    const leg = (mint: string, symbol: string, usd: string | null, amount = D(10)) => ({
      mint,
      symbol,
      amount,
      usd: usd === null ? null : D(usd),
      price: usd === null ? ({ kind: "missing" } as const) : ({ kind: "trade" } as const),
    });
    const swap = (id: string, sold: ReturnType<typeof leg>, pool: string | undefined): ChainEvent => ({
      kind: "swap",
      id,
      sig: id,
      wallet: MAIN,
      time: minute + 20,
      pool,
      sold: sold as never,
      bought: leg(SOL_MINT, "SOL", "10", D(1)) as never,
    });

    // A transfer has no `sold` leg; a swap with usd null has no trade price; a swap with no pool
    // cannot be looked up. Only the last swap is valid. With max=1, any wrongly admitted
    // candidate placed first would take the single slot and the valid swap would go unchecked.
    const transfer: ChainEvent = {
      kind: "transfer",
      id: "t",
      sig: "t",
      wallet: MAIN,
      time: minute + 5,
      direction: "out",
      counterparty: "Other",
      leg: leg(SOL_MINT, "SOL", null),
    } as never;
    const usdNull = swap("usdNull", leg(BONK, "BONK", null), "PoolX");
    const noPool = swap("noPool", leg(BONK, "BONK", "10"), undefined);
    const valid = swap("valid", leg(BONK, "BONK", "10.5"), "PoolX");

    const out = await checkTradePrices(cg, "solana", [transfer, usdNull, noPool, valid], 1);

    const checked = out.filter((e) => e.kind === "swap" && e.priceCheck !== undefined);
    expect(checked.map((e) => e.id)).toEqual(["valid"]);
    expect(out.find((e) => e.id === "valid")).toMatchObject({ priceCheck: { inside: true } });

    // Exactly one candle lookup, and it is for the valid swap's pool and token.
    expect(calls).toHaveLength(1);
    expect(calls[0]?.[1]).toBe("PoolX");
    expect((calls[0]?.[2] as { token?: string }).token).toBe(BONK);
  });
});

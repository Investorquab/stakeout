import { D, SOL_MINT } from "@owo/core";
import { describe, expect, it, vi } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const minute = 1767348000;

const swap = (id: string, pool: string | undefined) => ({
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
    usd: D("10.5"),
    price: { kind: "trade" as const, ref: id },
  },
  bought: {
    mint: SOL_MINT,
    symbol: "SOL",
    amount: D(1),
    usd: D("10.5"),
    price: { kind: "trade" as const, ref: id },
  },
});

describe("checkTradePrices candidate selection", () => {
  it("skips non-swap events and pool-less swaps, and never queries CoinGecko with an undefined pool", async () => {
    const poolMinuteCandles = vi.fn(async (_network: string, _pool: string, _opts: unknown) => ({
      data: { attributes: { ohlcv_list: [[minute, 1, 1.1, 0.9, 1, 100]] } },
    }));
    const cg = { poolMinuteCandles } as unknown as CoinGecko;

    const transfer = {
      kind: "transfer" as const,
      id: "t1",
      sig: "t1",
      wallet: MAIN,
      time: minute + 5,
      direction: "out" as const,
      counterparty: "x",
      leg: { mint: SOL_MINT, symbol: "SOL", amount: D(1), usd: null, price: { kind: "missing" as const } },
    };
    const events = [transfer, swap("poolless", undefined), swap("normal", "PoolX")] as never[];

    const out = await checkTradePrices(cg, "solana", events);

    expect(out).toHaveLength(3);
    const byId = new Map(out.map((e) => [(e as { id: string }).id, e as { priceCheck?: unknown }]));
    expect(byId.get("normal")?.priceCheck).toMatchObject({ minute, inside: true });
    expect(byId.get("poolless")?.priceCheck).toBeUndefined();
    expect(byId.get("t1")?.priceCheck).toBeUndefined();

    expect(poolMinuteCandles).toHaveBeenCalledTimes(1);
    for (const call of poolMinuteCandles.mock.calls) {
      expect(call[1]).not.toBeUndefined();
    }
    expect(poolMinuteCandles.mock.calls[0]?.[1]).toBe("PoolX");
  });
});

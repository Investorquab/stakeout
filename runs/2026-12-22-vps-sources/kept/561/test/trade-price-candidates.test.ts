import { type ChainEvent, D, SOL_MINT } from "@owo/core";
import { describe, expect, it, vi } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const SWAP_POOL = "PoolSwap11111111111111111111111111111111111";
const MOVE_POOL = "PoolMove11111111111111111111111111111111111";
const minute = 1767348000;

/** A non-swap event that carries every field a priced swap would. */
function moveWithPool(): ChainEvent {
  return {
    kind: "transfer",
    id: "move",
    sig: "move",
    wallet: MAIN,
    time: minute + 20,
    direction: "out",
    counterparty: "Elsewhere",
    pool: MOVE_POOL,
    leg: {
      mint: BONK,
      symbol: "BONK",
      amount: D(10),
      usd: D(10.5),
      price: { kind: "trade", ref: "move" },
    },
    sold: {
      mint: BONK,
      symbol: "BONK",
      amount: D(10),
      usd: D(10.5),
      price: { kind: "trade", ref: "move" },
    },
  } as unknown as ChainEvent;
}

function swap(): ChainEvent {
  return {
    kind: "swap",
    id: "swap",
    sig: "swap",
    wallet: MAIN,
    time: minute + 20,
    pool: SWAP_POOL,
    sold: {
      mint: BONK,
      symbol: "BONK",
      amount: D(10),
      usd: D(10.5),
      price: { kind: "trade", ref: "swap" },
    },
    bought: {
      mint: SOL_MINT,
      symbol: "SOL",
      amount: D(1),
      usd: D(10.5),
      price: { kind: "trade", ref: "swap" },
    },
  } as unknown as ChainEvent;
}

function stubCoinGecko() {
  const poolMinuteCandles = vi.fn(async (_network: string, _pool: string, _opts: { token: string }) => ({
    data: { attributes: { ohlcv_list: [[minute, 1, 1.1, 0.9, 1, 100]] } },
  }));
  return { cg: { poolMinuteCandles } as unknown as CoinGecko, poolMinuteCandles };
}

describe("trade price checks pick only swaps", () => {
  it("checks the swap's pool and mint and never a non-swap event with a pool", async () => {
    const { cg, poolMinuteCandles } = stubCoinGecko();
    // The non-swap event comes first, so a filter that lets it through would pick it.
    const out = await checkTradePrices(cg, "solana", [moveWithPool(), swap()]);

    expect(poolMinuteCandles).toHaveBeenCalledTimes(1);
    const [network, pool, opts] = poolMinuteCandles.mock.calls[0] ?? [];
    expect(network).toBe("solana");
    expect(pool).toBe(SWAP_POOL);
    expect(opts?.token).toBe(BONK);

    const [moved, swapped] = out;
    expect(moved?.kind).toBe("transfer");
    expect(moved).not.toHaveProperty("priceCheck");
    expect(swapped?.kind === "swap" && swapped.priceCheck?.inside).toBe(true);
  });

  it("with max=1 the single pick is the swap, not the earlier non-swap event", async () => {
    const { cg, poolMinuteCandles } = stubCoinGecko();
    const out = await checkTradePrices(cg, "solana", [moveWithPool(), swap()], 1);

    expect(poolMinuteCandles).toHaveBeenCalledTimes(1);
    expect(poolMinuteCandles.mock.calls[0]?.[1]).toBe(SWAP_POOL);
    expect(out[0]).not.toHaveProperty("priceCheck");
    expect(out[1]?.kind === "swap" && out[1].priceCheck?.inside).toBe(true);
  });
});

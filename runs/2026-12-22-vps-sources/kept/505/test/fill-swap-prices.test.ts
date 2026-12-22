import { D, SOL_MINT } from "@owo/core";
import { describe, expect, it, vi } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { fillSwapPrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";

describe("fillSwapPrices with a fully priced swap", () => {
  it("returns the same swap object and makes no market or price requests", async () => {
    const cg = { poolMinuteCandles: vi.fn(), tokenPools: vi.fn() } as unknown as CoinGecko;
    const s = {
      kind: "swap" as const,
      id: "priced",
      sig: "priced",
      wallet: MAIN,
      time: 1767348020,
      pool: "PoolBonkUsdc111111111111111111111111111111",
      sold: {
        mint: BONK,
        symbol: "BONK",
        amount: D(1_000_000),
        usd: D(40),
        price: { kind: "trade" as const, ref: "priced" },
      },
      bought: {
        mint: SOL_MINT,
        symbol: "SOL",
        amount: D(1),
        usd: D(40),
        price: { kind: "trade" as const, ref: "priced" },
      },
    };

    const out = await fillSwapPrices(cg, "solana", [s]);

    expect(out).toHaveLength(1);
    expect(out[0]).toBe(s);
    expect(cg.poolMinuteCandles).not.toHaveBeenCalled();
    expect(cg.tokenPools).not.toHaveBeenCalled();
  });
});

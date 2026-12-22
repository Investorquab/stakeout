import { describe, expect, it, vi } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { noMarketEvidence } from "../src/pricing";

const MINT = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";

describe("noMarketEvidence", () => {
  it("reports no market with no pool field when CoinGecko lists no pool for the token", async () => {
    const tokenPools = vi.fn(async () => []);
    const poolMinuteCandles = vi.fn(async () => ({ data: { attributes: { ohlcv_list: [] } } }));
    const cg = { tokenPools, poolMinuteCandles } as unknown as CoinGecko;

    const found = await noMarketEvidence(cg, "solana", MINT, 1767348030);

    expect(found).toEqual({ evidence: "CoinGecko lists no pool for this token" });
    expect(found).not.toHaveProperty("pool");
    expect(tokenPools).toHaveBeenCalledWith("solana", MINT);
    expect(poolMinuteCandles).not.toHaveBeenCalled();
  });
});

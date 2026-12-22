import { describe, expect, it, vi } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { noMarketEvidence } from "../src/pricing";

const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const DEEP_POOL = "DeadPool1111111111111111111111111111111111";
const TIME = 1767348000;

describe("noMarketEvidence minute-candle query", () => {
  it("asks the deepest pool for 1,000 empty-inclusive minute candles before the time, for the mint", async () => {
    const emptyCandles = { data: { attributes: { ohlcv_list: [] } } };
    const tokenPools = vi.fn().mockResolvedValue([{ attributes: { address: DEEP_POOL } }]);
    const poolMinuteCandles = vi.fn().mockResolvedValue(emptyCandles);
    const cg = { tokenPools, poolMinuteCandles } as unknown as CoinGecko;

    const found = await noMarketEvidence(cg, "solana", BONK, TIME);

    expect(found).toEqual({
      pool: DEEP_POOL,
      evidence: "no trades in its deepest pool in the 1,000 minutes before",
    });
    expect(poolMinuteCandles).toHaveBeenCalledTimes(1);
    expect(poolMinuteCandles).toHaveBeenCalledWith("solana", DEEP_POOL, {
      beforeTimestamp: TIME,
      limit: 1000,
      token: BONK,
      includeEmpty: true,
    });
  });
});

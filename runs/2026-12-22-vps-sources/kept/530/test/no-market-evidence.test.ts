import { describe, expect, it } from "vitest";
import type { Candle, CoinGecko } from "../src/coingecko";
import { noMarketEvidence } from "../src/pricing";

const NETWORK = "solana";
const MINT = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const POOL = "DeepPool1111111111111111111111111111111111";
const TIME = 1767348030;

// A CoinGecko stand-in with only the two calls noMarketEvidence makes.
function fakeCoinGecko(candles: Candle[]): CoinGecko {
  return {
    tokenPools: async () => [{ id: "p", attributes: { address: POOL } }],
    poolMinuteCandles: async () => ({ data: { attributes: { ohlcv_list: candles } } }),
  } as unknown as CoinGecko;
}

describe("noMarketEvidence over the minute window before a time", () => {
  it("finds a market when a candle inside the 60s window before the time has volume", async () => {
    // Timestamp 30s before `time`: inside the window; volume at index 5 is nonzero.
    const cg = fakeCoinGecko([[TIME - 30, 1, 1, 1, 1, 10]]);
    await expect(noMarketEvidence(cg, NETWORK, MINT, TIME)).resolves.toBeNull();
  });

  it("reports no market with the pool when the only volume is older than the 60s window", async () => {
    // Nonzero volume, but two minutes before `time`: outside the window, so it does not count.
    const cg = fakeCoinGecko([[TIME - 120_000, 1, 1, 1, 1, 10]]);
    await expect(noMarketEvidence(cg, NETWORK, MINT, TIME)).resolves.toEqual({
      pool: POOL,
      evidence: "no trades in its deepest pool in the 1,000 minutes before",
    });
  });
});

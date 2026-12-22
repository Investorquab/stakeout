import { describe, expect, it } from "vitest";
import type { CgOhlcv, CgPool, CoinGecko } from "../src/coingecko";
import { noMarketEvidence } from "../src/pricing";

const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const TOP_POOL = "TopPool11111111111111111111111111111111111";
const time = 1767348000;

describe("noMarketEvidence", () => {
  it("reports no market when the deepest pool's trades all fall before the window", async () => {
    // Candles with volume, but every timestamp is at or before time - 60_000: nothing inside the window.
    const stale: CgOhlcv = {
      data: {
        attributes: {
          ohlcv_list: [
            [time - 60_000, 1, 1.1, 0.9, 1, 500],
            [time - 3_600_000, 1, 1.1, 0.9, 1, 800],
          ],
        },
      },
    };
    const pools = [{ attributes: { address: TOP_POOL } }] as unknown as CgPool[];
    const cg = {
      tokenPools: async () => pools,
      poolMinuteCandles: async () => stale,
    } as unknown as CoinGecko;

    const found = await noMarketEvidence(cg, "solana", BONK, time);
    expect(found).toEqual({
      pool: TOP_POOL,
      evidence: "no trades in its deepest pool in the 1,000 minutes before",
    });
  });
});

import { describe, expect, it } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { noMarketEvidence } from "../src/pricing";

const NETWORK = "solana";
const MINT = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const POOL = "DeadPool1111111111111111111111111111111111";
const TIME = 1767348030;

interface PoolCall {
  network: string;
  pool: string;
  opts: { beforeTimestamp: number; limit: number; token: string; includeEmpty: boolean };
}

/**
 * A fake client for the pool's minute candles. Like the real endpoint, it returns zero-volume
 * minutes only when `includeEmpty` is requested; otherwise it returns only minutes that traded.
 */
function fakeClient(calls: PoolCall[]): CoinGecko {
  const fake = {
    async tokenPools() {
      return [{ id: POOL, attributes: { address: POOL } }];
    },
    async poolMinuteCandles(network: string, pool: string, opts: PoolCall["opts"]) {
      calls.push({ network, pool, opts });
      const ohlcv_list = opts.includeEmpty
        ? [[TIME - 30, 1, 1, 1, 1, 0]] // zero volume: no trade in that minute
        : [[TIME - 30, 1, 1, 1, 1, 250]]; // a trade happened: must not count as "no market"
      return { data: { attributes: { ohlcv_list } } };
    },
  };
  return fake as unknown as CoinGecko;
}

describe("noMarketEvidence", () => {
  it("asks the deepest pool for empty minutes and reports its address when it had no trades", async () => {
    const calls: PoolCall[] = [];
    const found = await noMarketEvidence(fakeClient(calls), NETWORK, MINT, TIME);

    expect(calls).toHaveLength(1);
    expect(calls[0]).toEqual({
      network: NETWORK,
      pool: POOL,
      opts: { beforeTimestamp: TIME, limit: 1000, token: MINT, includeEmpty: true },
    });
    expect(found).toEqual({
      pool: POOL,
      evidence: "no trades in its deepest pool in the 1,000 minutes before",
    });
  });
});

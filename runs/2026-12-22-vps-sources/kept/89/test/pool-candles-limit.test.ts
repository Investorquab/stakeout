import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { type StandIn, standIn } from "./stand-in";

const POOL = "PoolBonkUsdc111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
const emptyCandles = { data: { attributes: { ohlcv_list: [] } } };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("poolMinuteCandles limit query", () => {
  it("defaults the limit to 5 when the caller gives none", async () => {
    server = await standIn(() => ({ json: emptyCandles }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    await cg.poolMinuteCandles("solana", POOL, { beforeTimestamp: 1767348000, token: BONK });
    expect(server.hits).toHaveLength(1);
    expect(server.hits[0]?.path).toBe(`/onchain/networks/solana/pools/${POOL}/ohlcv/minute`);
    expect(server.hits[0]?.query.get("limit")).toBe("5");
  });

  it("sends an explicit limit unchanged", async () => {
    server = await standIn(() => ({ json: emptyCandles }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    await cg.poolMinuteCandles("solana", POOL, { beforeTimestamp: 1767348000, limit: 12, token: BONK });
    expect(server.hits).toHaveLength(1);
    expect(server.hits[0]?.query.get("limit")).toBe("12");
  });
});

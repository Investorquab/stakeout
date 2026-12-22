import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { type StandIn, standIn } from "./stand-in";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
const POOL = "PoolBonkUsdc111111111111111111111111111111";

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("CoinGecko.poolMinuteCandles request", () => {
  it("requests the pool's minute OHLCV with USD pricing and the documented defaults", async () => {
    server = await standIn(() => ({ json: { data: { attributes: { ohlcv_list: [] } } } }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });

    await cg.poolMinuteCandles("solana", POOL, { beforeTimestamp: 1767348000 });

    expect(server.hits).toHaveLength(1);
    const hit = server.hits[0];
    expect(hit?.path).toContain(`/onchain/networks/solana/pools/${POOL}/ohlcv/minute`);
    expect(hit?.query.get("aggregate")).toBe("1");
    expect(hit?.query.get("currency")).toBe("usd");
    expect(hit?.query.get("token")).toBe("base");
    expect(hit?.query.get("include_empty_intervals")).toBe("true");
    expect(hit?.query.get("before_timestamp")).toBe("1767348000");
    expect(hit?.query.get("limit")).toBe("5");
  });

  it("passes an explicit token, limit and includeEmpty through to the query", async () => {
    server = await standIn(() => ({ json: { data: { attributes: { ohlcv_list: [] } } } }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });

    await cg.poolMinuteCandles("solana", POOL, {
      beforeTimestamp: 1767348000,
      limit: 10,
      token: "quote",
      includeEmpty: false,
    });

    const hit = server.hits[0];
    expect(hit?.query.get("currency")).toBe("usd");
    expect(hit?.query.get("token")).toBe("quote");
    expect(hit?.query.get("limit")).toBe("10");
    expect(hit?.query.get("include_empty_intervals")).toBe("false");
  });
});

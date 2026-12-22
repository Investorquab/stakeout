import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { fixture, type StandIn, standIn } from "./stand-in";

const POOL = "PoolBonkUsdc111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("pool minute candles: include_empty_intervals", () => {
  it("asks for empty intervals when includeEmpty is not given", async () => {
    server = await standIn(() => ({ json: fixture("ohlcv.json") }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    await cg.poolMinuteCandles("solana", POOL, { beforeTimestamp: 1767348000 });
    expect(server.hits).toHaveLength(1);
    expect(server.hits[0]?.query.get("include_empty_intervals")).toBe("true");
  });

  it("sends include_empty_intervals=false when includeEmpty is false", async () => {
    server = await standIn(() => ({ json: fixture("ohlcv.json") }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    await cg.poolMinuteCandles("solana", POOL, { beforeTimestamp: 1767348000, includeEmpty: false });
    expect(server.hits).toHaveLength(1);
    expect(server.hits[0]?.query.get("include_empty_intervals")).toBe("false");
  });
});

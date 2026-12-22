import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
const sleep = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("CoinGecko window concurrency", () => {
  it("never has more requests in flight than its concurrency, and reaches it", async () => {
    server = await standIn(() => ({ json: { data: [] } }));
    const base = server.url;
    let inFlight = 0;
    let peak = 0;
    // Delay each request before it is sent so overlapping requests are observable.
    const delayedFetch = async (url: string, init?: RequestInit): Promise<Response> => {
      inFlight++;
      peak = Math.max(peak, inFlight);
      try {
        await sleep(25);
        return await fetch(url, init);
      } finally {
        inFlight--;
      }
    };
    const limit = 2;
    const cg = new CoinGecko({
      apiKey: "k",
      plan: "pro",
      baseUrl: base,
      retry: noWait,
      fetch: delayedFetch,
      now: () => Date.parse("2027-01-01T00:00:00Z"),
      concurrency: limit,
    });
    // 12 monthly-ish spans, well above the limit of 2.
    await cg.walletTrades(
      "solana",
      MAIN,
      Date.parse("2026-01-01T00:00:00Z"),
      Date.parse("2026-12-01T00:00:00Z"),
    );
    expect(server.hits).toHaveLength(12);
    expect(peak).toBeLessThanOrEqual(limit);
    expect(peak).toBe(limit);
  });
});

import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko, type CoinGeckoConfig } from "../src/coingecko";
import type { Fetch } from "../src/http";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

/** Wraps the real transport and holds each request open, recording the peak number in flight. */
function measuredFetch(base: Fetch): { fetch: Fetch; peak: () => number } {
  let open = 0;
  let most = 0;
  return {
    fetch: async (input, init) => {
      open++;
      most = Math.max(most, open);
      try {
        await new Promise((ok) => setTimeout(ok, 20));
        return await base(input, init);
      } finally {
        open--;
      }
    },
    peak: () => most,
  };
}

async function readWindows(config: Partial<CoinGeckoConfig>): Promise<{ rows: number; peak: number; windows: number }> {
  server = await standIn((url) => ({
    json: { data: [{ id: url.searchParams.get("from") ?? "", type: "trade", attributes: {} }] },
  }));
  const meter = measuredFetch((u, i) => fetch(u, i));
  const cg = new CoinGecko({
    apiKey: "k",
    plan: "pro",
    baseUrl: server.url,
    retry: noWait,
    now: () => Date.parse("2027-01-01T00:00:00Z"),
    fetch: meter.fetch,
    ...config,
  });
  const rows = await cg.walletTrades(
    "solana",
    MAIN,
    Date.parse("2026-01-01T00:00:00Z"),
    Date.parse("2026-12-01T00:00:00Z"),
  );
  return { rows: rows.length, peak: meter.peak(), windows: server.hits.length };
}

describe("CoinGecko window concurrency", () => {
  it("reads several windows at once by default, and never more than the window count", async () => {
    const r = await readWindows({});
    expect(r.rows).toBe(r.windows);
    expect(r.peak).toBeGreaterThan(1);
    expect(r.peak).toBeLessThanOrEqual(Math.min(6, r.windows));
  });

  it("never exceeds an explicit concurrency limit", async () => {
    const r = await readWindows({ concurrency: 2 });
    expect(r.rows).toBe(r.windows);
    expect(r.peak).toBeGreaterThanOrEqual(1);
    expect(r.peak).toBeLessThanOrEqual(2);
  });
});

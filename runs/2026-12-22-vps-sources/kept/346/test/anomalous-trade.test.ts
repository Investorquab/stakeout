import type { SwapEvent } from "@owo/core";
import { afterEach, describe, expect, it } from "vitest";
import { type CgTrade, CoinGecko } from "../src/coingecko";
import { walletEvents } from "../src/normalize";
import { fillSwapPrices } from "../src/pricing";
import { fixture, type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const POOL = "PoolBonkUsdc111111111111111111111111111111";
const CANDLE_MINUTE = 1767348000; // 2026-01-02T10:00:00Z, the candle in ohlcv.json
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

/** A sell of 1,000,000 BONK for 40 USDC whose reported trade prices ($0.5 and $1) differ from the candle ($0.00004). */
function trade(is_anomalous?: boolean): CgTrade {
  const attributes: CgTrade["attributes"] = {
    pool_address: POOL,
    pool_dex: "raydium",
    block_number: 2,
    block_timestamp: "2026-01-02T10:00:00Z",
    tx_hash: "sigX",
    tx_from_address: MAIN,
    kind: "sell",
    from_token_address: BONK,
    to_token_address: USDC,
    from_token_amount: "1000000.0",
    to_token_amount: "40.0",
    price_from_in_usd: "0.5",
    price_to_in_usd: "1.0",
    volume_in_usd: "500000.0",
  };
  if (is_anomalous !== undefined) attributes.is_anomalous = is_anomalous;
  return { id: "solana_2_sigX_0_1767348000", type: "trade", attributes };
}

function swapsOf(trades: CgTrade[]): SwapEvent[] {
  return walletEvents(MAIN, trades, [], [], new Map()).filter((e): e is SwapEvent => e.kind === "swap");
}

const candleRoute = (url: URL) =>
  url.pathname.includes("/ohlcv/minute")
    ? { json: fixture("ohlcv.json") }
    : { status: 404, json: {} };

describe("anomalous trades are priced from the pool's candle", () => {
  it("uses the candle price on both legs when a trade is flagged anomalous, even with a reported price", async () => {
    server = await standIn(candleRoute);
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    const [s] = await fillSwapPrices(cg, "solana", swapsOf([trade(true)]));

    // Sold leg: 1,000,000 BONK at the candle close of $0.00004, not the reported $0.5.
    expect(s?.sold.price).toEqual({ kind: "candle", pool: POOL, minute: CANDLE_MINUTE });
    expect(s?.sold.usd?.toString()).toBe("40");
    // Bought leg: 40 USDC also priced from the candle, not the reported $1.
    expect(s?.bought.price).toEqual({ kind: "candle", pool: POOL, minute: CANDLE_MINUTE });
    // Both legs asked the pool's candles for their own token.
    expect(server.hits.map((h) => h.query.get("token"))).toEqual([BONK, USDC]);
  });

  it("keeps the reported trade price on a trade not flagged anomalous", async () => {
    server = await standIn(candleRoute);
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    for (const flag of [false, undefined]) {
      const [s] = await fillSwapPrices(cg, "solana", swapsOf([trade(flag)]));
      expect(s?.sold.price).toEqual({ kind: "trade", ref: "solana_2_sigX_0_1767348000" });
      expect(s?.sold.usd?.toString()).toBe("500000");
      expect(s?.bought.price.kind).toBe("trade");
      expect(s?.bought.usd?.toString()).toBe("40");
    }
    // Priced from the trade itself, so no candle was requested.
    expect(server.hits).toHaveLength(0);
  });
});

import { D, SOL_MINT } from "@owo/core";
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { fillSwapPrices } from "../src/pricing";
import { fixture, type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const POOL = "PoolBonkUsdc111111111111111111111111111111";
const TIME = 1767348030;
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

/** A pool swap: sold BONK, bought SOL. A null `usd` leaves that leg without a trade price. */
const poolSwap = (soldUsd: string | null, boughtUsd: string | null) => ({
  kind: "swap" as const,
  id: "pricing-swap",
  sig: "pricing-swap",
  wallet: MAIN,
  time: TIME,
  pool: POOL,
  sold: {
    mint: BONK,
    symbol: "BONK",
    amount: D(1_000_000),
    usd: soldUsd === null ? null : D(soldUsd),
    price: soldUsd === null ? { kind: "missing" as const } : { kind: "trade" as const, ref: "sold" },
  },
  bought: {
    mint: SOL_MINT,
    symbol: "SOL",
    amount: D(1),
    usd: boughtUsd === null ? null : D(boughtUsd),
    price: boughtUsd === null ? { kind: "missing" as const } : { kind: "trade" as const, ref: "bought" },
  },
});

describe("filling swap prices from pool candles", () => {
  it("prices an unpriced sold leg from the pool's minute candle when the bought leg is priced", async () => {
    server = await standIn((url) => ({
      json: url.pathname.includes("/ohlcv/minute") ? fixture("ohlcv.json") : {},
    }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    const [s] = await fillSwapPrices(cg, "solana", [poolSwap(null, "25")]);

    // Sold leg comes from the candle close ($0.00004 per BONK), not left null.
    expect(s?.sold.usd?.toString()).toBe("40");
    expect(s?.sold.price).toEqual({ kind: "candle", pool: POOL, minute: 1767348000 });
    // The bought leg already had a price and is kept as it was.
    expect(s?.bought.usd?.toString()).toBe("25");
    expect(s?.bought.price).toEqual({ kind: "trade", ref: "bought" });
    // Exactly one candle lookup, for the sold token in the swap's pool.
    expect(server.hits).toHaveLength(1);
    expect(server.hits[0]?.query.get("token")).toBe(BONK);
  });

  it("returns a fully priced pool swap unchanged, without any candle or market lookup", async () => {
    server = await standIn(() => ({ json: {} }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    const swap = poolSwap("40", "25");
    const [out] = await fillSwapPrices(cg, "solana", [swap]);

    expect(out).toBe(swap);
    expect(server.hits).toHaveLength(0);
  });
});

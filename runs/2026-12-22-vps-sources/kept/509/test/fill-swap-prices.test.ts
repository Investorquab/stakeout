import { D, type SwapEvent } from "@owo/core";
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { fillSwapPrices } from "../src/pricing";
import { fixture, type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const POOL = "PoolAddr1111111111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
});

describe("pricing a swap leg with no trade price", () => {
  it("prices the unpriced bought leg from the pool candle and leaves the priced sold leg alone", async () => {
    server = await standIn((url) => {
      if (url.pathname.includes("/ohlcv/minute")) return { json: fixture("ohlcv.json") };
      return { status: 404, json: {} };
    });
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    // time 1767348030 falls in the minute 1767348000, the first candle of the fixture (close 0.00004).
    const swap: SwapEvent = {
      kind: "swap",
      id: "s1",
      wallet: MAIN,
      time: 1767348030,
      sig: "s1",
      pool: POOL,
      sold: {
        mint: USDC,
        symbol: "USDC",
        amount: D("2"),
        usd: D("2"),
        price: { kind: "trade", ref: "t1" },
      },
      bought: {
        mint: BONK,
        symbol: "Bonk",
        amount: D("1000"),
        usd: null,
        price: { kind: "missing" },
      },
    };

    const [out] = await fillSwapPrices(cg, "solana", [swap]);
    if (!out || out.kind !== "swap") throw new Error("expected a swap back");

    // Bought leg priced from the candle: 1000 units x 0.00004 USD.
    expect(out.bought.usd?.toString()).toBe("0.04");
    expect(out.bought.price).toEqual({ kind: "candle", pool: POOL, minute: 1767348000 });
    // Sold leg was already priced and is untouched.
    expect(out.sold).toEqual(swap.sold);
    // The candle lookup was made for the bought token.
    expect(server.hits.filter((h) => h.path.includes("/ohlcv/minute"))[0]?.query.get("token")).toBe(BONK);
  });
});

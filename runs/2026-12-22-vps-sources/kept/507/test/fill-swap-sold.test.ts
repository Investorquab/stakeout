import { D } from "@owo/core";
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { fillSwapPrices } from "../src/pricing";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("fillSwapPrices with a priced bought leg and an unpriced sold leg", () => {
  it("prices the sold leg from its pool's minute candle even though the bought leg already has a USD value", async () => {
    const minute = 1767348000;
    server = await standIn(() => ({
      json: { data: { attributes: { ohlcv_list: [[minute, 1, 1.1, 0.9, 2, 100]] } } },
    }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    const swap = {
      kind: "swap" as const,
      id: "s1",
      sig: "s1",
      wallet: MAIN,
      time: minute + 20,
      pool: "PoolBonkUsdc111111111111111111111111111111",
      sold: {
        mint: BONK,
        symbol: "BONK",
        amount: D(10),
        usd: null,
        price: { kind: "missing" as const },
      },
      bought: {
        mint: USDC,
        symbol: "USDC",
        amount: D(5),
        usd: D(5),
        price: { kind: "trade" as const, ref: "s1" },
      },
    };

    const [s] = await fillSwapPrices(cg, "solana", [swap]);

    // 10 BONK at the candle close of $2 each.
    expect(s?.sold.usd?.toString()).toBe("20");
    expect(s?.sold.price).toEqual({
      kind: "candle",
      pool: "PoolBonkUsdc111111111111111111111111111111",
      minute,
    });
    expect(s?.bought.usd?.toString()).toBe("5");
    expect(server.hits[0]?.query.get("token")).toBe(BONK);
  });
});

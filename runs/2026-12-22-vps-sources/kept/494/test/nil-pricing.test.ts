import { D, SOL_MINT } from "@owo/core";
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { fillSwapPrices } from "../src/pricing";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const noWait = { retries: 3, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("nil pricing when the token has a market", () => {
  it("leaves an unpriced leg unchanged when its pool traded around the time", async () => {
    const time = 1767348030;
    const minute = time - (time % 60);
    // A candle after the event time: it is not a price for the event, but it shows the pool traded.
    const activeCandles = {
      data: { attributes: { ohlcv_list: [[minute + 60, 1, 1, 1, 1, 50]] } },
    };
    server = await standIn((url) =>
      url.pathname.endsWith("/pools") && url.pathname.includes("/tokens/")
        ? {
            json: {
              data: [{ id: "p", attributes: { address: "LivePool11111111111111111111111111111111111" } }],
            },
          }
        : { json: url.pathname.includes("/ohlcv/minute") ? activeCandles : {} },
    );
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    const sold = {
      mint: BONK,
      symbol: "BONK",
      amount: D(10),
      usd: null,
      price: { kind: "missing" as const },
    };
    const swap = {
      kind: "swap" as const,
      id: "live",
      sig: "live",
      wallet: MAIN,
      time,
      pool: "LivePool11111111111111111111111111111111111",
      sold,
      bought: {
        mint: SOL_MINT,
        symbol: "SOL",
        amount: D(1),
        usd: D(1),
        price: { kind: "trade" as const, ref: "live" },
      },
    };
    const [out] = await fillSwapPrices(cg, "solana", [swap]);
    // The sold leg has a market, so it is returned as the same object: still unpriced, not nil.
    expect(out?.sold).toBe(sold);
    expect(out?.sold.usd).toBeNull();
    expect(out?.sold.price.kind).toBe("missing");
  });
});

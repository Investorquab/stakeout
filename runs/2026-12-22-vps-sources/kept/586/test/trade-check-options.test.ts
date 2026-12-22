import { D, SOL_MINT } from "@owo/core";
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const noWait = { retries: 3, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("trade price check candle request", () => {
  const minute = 1767348000;
  const swap = {
    kind: "swap" as const,
    id: "in",
    sig: "in",
    wallet: MAIN,
    time: minute + 20,
    pool: "PoolX",
    sold: {
      mint: BONK,
      symbol: "BONK",
      amount: D(10),
      usd: D("10.5"),
      price: { kind: "trade" as const, ref: "in" },
    },
    bought: {
      mint: SOL_MINT,
      symbol: "SOL",
      amount: D(1),
      usd: D("10.5"),
      price: { kind: "trade" as const, ref: "in" },
    },
  };

  it("asks for non-empty candles only, scoped to the sold token and the trade's minute", async () => {
    server = await standIn(() => ({ json: { data: { attributes: { ohlcv_list: [] } } } }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    await checkTradePrices(cg, "solana", [swap]);
    expect(server.hits).toHaveLength(1);
    const q = server.hits[0]?.query;
    expect(server.hits[0]?.path).toBe("/onchain/networks/solana/pools/PoolX/ohlcv/minute");
    expect(q?.get("include_empty_intervals")).toBe("false");
    expect(q?.get("before_timestamp")).toBe(String(minute + 60));
    expect(q?.get("limit")).toBe("2");
    expect(q?.get("token")).toBe(BONK);
  });

  it("attaches no price check when the only candle for the minute is an empty zero-volume one", async () => {
    // Behaves like the API: empty intervals are only returned when asked for.
    server = await standIn((url) => {
      const empty = url.searchParams.get("include_empty_intervals") === "true";
      const list = empty ? [[minute, 1, 1.1, 0.9, 1, 0]] : [];
      return { json: { data: { attributes: { ohlcv_list: list } } } };
    });
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    const [out] = await checkTradePrices(cg, "solana", [swap]);
    expect(out?.kind === "swap" ? out.priceCheck : "missing").toBeUndefined();
  });
});

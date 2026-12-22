import { D, SOL_MINT } from "@owo/core";
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const noWait = { retries: 3, baseDelayMs: 1, sleep: async () => {} };
const minute = 1767348000;

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

type Price = { kind: "trade"; ref: string } | { kind: "missing" };

const swap = (
  id: string,
  over: { pool?: string; soldPrice?: Price; soldUsd?: string | null; soldAmount?: number } = {},
) => ({
  kind: "swap" as const,
  id,
  sig: id,
  wallet: MAIN,
  time: minute + 20,
  pool: over.pool === undefined ? "PoolX" : over.pool,

  sold: {
    mint: BONK,
    symbol: "BONK",
    amount: D(over.soldAmount ?? 10),
    usd: over.soldUsd === undefined ? D("10") : over.soldUsd === null ? null : D(over.soldUsd),
    price: over.soldPrice ?? ({ kind: "trade", ref: id } as Price),
  },
  bought: {
    mint: SOL_MINT,
    symbol: "SOL",
    amount: D(1),
    usd: D("10"),
    price: { kind: "trade" as const, ref: id },
  },
});

describe("trade price checks only for qualifying swaps", () => {
  it("checks and requests a candle only for swaps with pool, trade price, USD, and sold amount > 0", async () => {
    server = await standIn(() => ({
      json: { data: { attributes: { ohlcv_list: [[minute, 1, 1.1, 0.9, 1, 100]] } } },
    }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    const events = [
      swap("qualifies"),
      { ...swap("noPool"), pool: undefined },
      swap("notTrade", { soldPrice: { kind: "missing" } }),
      swap("noUsd", { soldUsd: null }),
      swap("zeroSold", { soldAmount: 0 }),
    ];

    const out = await checkTradePrices(cg, "solana", events);

    const checked = out.filter((e) => e.kind === "swap" && e.priceCheck !== undefined).map((e) => e.id);
    expect(checked).toEqual(["qualifies"]);
    for (const e of out) {
      if (e.kind === "swap" && e.id !== "qualifies") expect(e.priceCheck).toBeUndefined();
    }
    expect(server.hits).toHaveLength(1);
    expect(server.hits[0]?.query.get("before_timestamp")).toBe(String(minute + 60));
    expect(server.hits[0]?.query.get("token")).toBe(BONK);
  });
});

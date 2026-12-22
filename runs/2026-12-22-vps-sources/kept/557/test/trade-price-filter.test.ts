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

describe("trade price checks select only trade swaps with a pool", () => {
  it("checks only the valid trade swap and ignores swaps without a trade price and non-swap events", async () => {
    const minute = 1767348000;
    server = await standIn(() => ({
      json: { data: { attributes: { ohlcv_list: [[minute, 1, 1.1, 0.9, 1, 100]] } } },
    }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });

    const leg = (usd: string, price: { kind: "trade"; ref: string } | { kind: "candle"; pool: string; minute: number }) => ({
      mint: BONK,
      symbol: "BONK",
      amount: D(10),
      usd: D(usd),
      price,
    });
    const base = { kind: "swap" as const, wallet: MAIN, time: minute + 20 };

    // A valid trade swap: must be checked.
    const valid = {
      ...base,
      id: "valid",
      sig: "valid",
      pool: "PoolX",
      sold: leg("10.5", { kind: "trade", ref: "valid" }),
      bought: { ...leg("10.5", { kind: "trade", ref: "valid" }), mint: SOL_MINT, symbol: "SOL", amount: D(1) },
    };
    // A swap with no pool: must not be checked.
    const noPool = {
      ...base,
      id: "noPool",
      sig: "noPool",
      pool: null,
      sold: leg("10.5", { kind: "trade", ref: "noPool" }),
      bought: { ...leg("10.5", { kind: "trade", ref: "noPool" }), mint: SOL_MINT, symbol: "SOL", amount: D(1) },
    };
    // A swap whose sold price is not a trade price: must not be checked.
    const notTrade = {
      ...base,
      id: "notTrade",
      sig: "notTrade",
      pool: "PoolX",
      sold: leg("10.5", { kind: "candle", pool: "PoolX", minute }),
      bought: { ...leg("10.5", { kind: "candle", pool: "PoolX", minute }), mint: SOL_MINT, symbol: "SOL", amount: D(1) },
    };
    // A transfer has no sold field: must be passed through untouched.
    const transfer = {
      kind: "transfer" as const,
      id: "move:0",
      wallet: MAIN,
      time: minute + 20,
      sig: "move",
      direction: "out" as const,
      counterparty: "Other1111111111111111111111111111111111111",
      leg: { mint: SOL_MINT, symbol: "SOL", amount: D(1), usd: null, price: { kind: "missing" as const } },
    };

    const events = [noPool, notTrade, transfer, valid];
    const out = await checkTradePrices(cg, "solana", events as never);

    // Only the valid trade swap reaches the pool's minute candle endpoint.
    expect(server.hits).toHaveLength(1);
    expect(server.hits[0]?.path).toContain("/ohlcv/minute");

    const byId = new Map(out.map((e) => [e.id, e]));
    expect(byId.get("valid")).toMatchObject({ priceCheck: { inside: true } });
    expect(byId.get("noPool")).not.toHaveProperty("priceCheck");
    expect(byId.get("notTrade")).not.toHaveProperty("priceCheck");
    expect(byId.get("move:0")).toEqual(transfer);
  });
});

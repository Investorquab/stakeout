import { D, SOL_MINT } from "@owo/core";
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { fillSwapPrices } from "../src/pricing";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const POOL = "PoolX1111111111111111111111111111111111111";
const MINUTE = 1767348000;
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

// A pool swap; `sold` and `bought` carry their USD values (null = not yet priced).
const swap = (id: string, soldUsd: string | null, boughtUsd: string | null, withPool = true) => ({
  kind: "swap" as const,
  id,
  sig: id,
  wallet: MAIN,
  time: MINUTE + 20,
  ...(withPool ? { pool: POOL } : {}),
  sold: {
    mint: BONK,
    symbol: "BONK",
    amount: D(10),
    usd: soldUsd === null ? null : D(soldUsd),
    price: soldUsd === null ? { kind: "missing" as const } : { kind: "trade" as const, ref: id },
  },
  bought: {
    mint: SOL_MINT,
    symbol: "SOL",
    amount: D(3),
    usd: boughtUsd === null ? null : D(boughtUsd),
    price: boughtUsd === null ? { kind: "missing" as const } : { kind: "trade" as const, ref: id },
  },
});

// One-minute candle at MINUTE with a close of 2 USD per unit.
const candleServer = () =>
  standIn((url) => ({
    json: url.pathname.includes("/ohlcv/minute")
      ? { data: { attributes: { ohlcv_list: [[MINUTE, 1, 2.5, 0.5, 2, 100]] } } }
      : {},
  }));

describe("filling swap prices: which swaps are left alone", () => {
  it("fills the missing bought leg from the candle when the sold leg is already priced", async () => {
    server = await candleServer();
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    const [s] = await fillSwapPrices(cg, "solana", [swap("half", "5", null)]);
    expect(s?.kind === "swap" && s.sold.usd?.toString()).toBe("5");
    // 3 SOL at a close of 2 USD each.
    expect(s?.kind === "swap" && s.bought.usd?.toString()).toBe("6");
    expect(s?.kind === "swap" && s.bought.price).toEqual({ kind: "candle", pool: POOL, minute: MINUTE });
    expect(server.hits.some((h) => h.path.includes("/ohlcv/minute"))).toBe(true);
  });

  it("returns a swap with both legs already priced unchanged, without any candle lookup", async () => {
    server = await candleServer();
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    const priced = swap("both", "5", "6");
    const [s] = await fillSwapPrices(cg, "solana", [priced]);
    expect(s).toBe(priced);
    expect(server.hits).toHaveLength(0);
  });

  it("passes a swap with no pool through untouched, without any candle lookup", async () => {
    server = await candleServer();
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    const poolless = swap("nopool", null, null, false);
    const [s] = await fillSwapPrices(cg, "solana", [poolless]);
    expect(s).toBe(poolless);
    expect(s?.kind === "swap" && s.bought.usd).toBeNull();
    expect(server.hits).toHaveLength(0);
  });
});

import { D, SOL_MINT } from "@owo/core";
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const minute = 1767348000;
const noWait = { retries: 3, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

const swap = (id: string, pool: string) => ({
  kind: "swap" as const,
  id,
  sig: id,
  wallet: MAIN,
  time: minute + 20,
  pool,
  sold: {
    mint: BONK,
    symbol: "BONK",
    amount: D(10),
    usd: D("10.5"),
    price: { kind: "trade" as const, ref: id },
  },
  bought: {
    mint: SOL_MINT,
    symbol: "SOL",
    amount: D(1),
    usd: D("10.5"),
    price: { kind: "trade" as const, ref: id },
  },
});

const transfer = {
  kind: "transfer" as const,
  id: "moveSig:sol:0",
  wallet: MAIN,
  time: minute + 20,
  sig: "moveSig",
  direction: "out" as const,
  counterparty: "Elsewhere111111111111111111111111111111111",
  leg: {
    mint: SOL_MINT,
    symbol: "SOL",
    amount: D(1),
    usd: null,
    price: { kind: "missing" as const },
  },
};

describe("checkTradePrices leaves unchecked events untouched", () => {
  it("returns the same object for a swap whose minute candle is missing", async () => {
    server = await standIn((url) => ({
      json: url.pathname.includes("/pools/PoolChecked/")
        ? { data: { attributes: { ohlcv_list: [[minute, 1, 1.1, 0.9, 1, 100]] } } }
        : { data: { attributes: { ohlcv_list: [] } } },
    }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    const checked = swap("checked", "PoolChecked");
    const unchecked = swap("unchecked", "PoolEmpty");
    const out = await checkTradePrices(cg, "solana", [checked, unchecked, transfer]);

    const [a, b, t] = out;
    if (a?.kind !== "swap" || b?.kind !== "swap") throw new Error("expected swaps");
    expect(a.priceCheck?.inside).toBe(true);
    expect(b).toBe(unchecked);
    expect("priceCheck" in b).toBe(false);
    expect(t).toBe(transfer);
    expect(server.hits).toHaveLength(2);
  });

  it("returns the same object for a swap whose candle request throws", async () => {
    server = await standIn((url) => ({
      status: url.pathname.includes("/pools/PoolBroken/") ? 500 : 200,
      json: url.pathname.includes("/pools/PoolBroken/")
        ? { error: "boom" }
        : { data: { attributes: { ohlcv_list: [[minute, 1, 1.1, 0.9, 1, 100]] } } },
    }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    const checked = swap("checked", "PoolChecked");
    const broken = swap("broken", "PoolBroken");
    const out = await checkTradePrices(cg, "solana", [checked, broken]);

    const [a, b] = out;
    if (a?.kind !== "swap" || b?.kind !== "swap") throw new Error("expected swaps");
    expect(a.priceCheck?.inside).toBe(true);
    expect(b).toBe(broken);
    expect("priceCheck" in b).toBe(false);
  });
});

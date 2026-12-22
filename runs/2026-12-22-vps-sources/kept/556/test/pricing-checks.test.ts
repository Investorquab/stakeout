import { type ChainEvent, D } from "@owo/core";
import { describe, expect, it } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BOT = "BotWa11et22222222222222222222222222222222222";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const minute = 1767348000;

type Call = { pool: string; token: string };

/** A stand-in client that records every pool candle request and returns one fixed candle. */
function recordingClient(calls: Call[]): CoinGecko {
  return {
    async poolMinuteCandles(_network: string, pool: string, opts: { token: string }) {
      calls.push({ pool, token: opts.token });
      return { data: { attributes: { ohlcv_list: [[minute, 1, 1.1, 0.9, 1, 100]] } } };
    },
  } as unknown as CoinGecko;
}

function swap(id: string, pool: string | null, price: string, usd: string | null, amount = "10") {
  return {
    kind: "swap",
    id,
    sig: id,
    wallet: MAIN,
    time: minute + 20,
    pool,
    sold: {
      mint: BONK,
      symbol: "BONK",
      amount: D(amount),
      usd: usd === null ? null : D(usd),
      price: { kind: price, ref: id },
    },
    bought: {
      mint: BOT,
      symbol: "SOL",
      amount: D(1),
      usd: D(usd ?? 0),
      price: { kind: "trade", ref: id },
    },
  };
}

const transfer = {
  kind: "transfer",
  id: "move",
  sig: "move",
  wallet: MAIN,
  time: minute + 30,
  direction: "out",
  counterparty: BOT,
  leg: { mint: BONK, symbol: "BONK", amount: D(5), usd: null, price: { kind: "missing" } },
};

describe("checkTradePrices candidate selection", () => {
  it("checks only a trade swap with a pool and a dollar value, and ignores other events", async () => {
    const calls: Call[] = [];
    const cg = recordingClient(calls);
    const events = [
      swap("valid", "PoolX", "trade", "10.5"),
      // No pool: must not be checked, and must not reach the candle endpoint with a null pool.
      swap("nopool", null, "trade", "20"),
      // Trade price missing although a dollar value exists: not a trade-priced swap.
      swap("missing", "PoolY", "missing", "20"),
      transfer,
    ] as unknown as ChainEvent[];

    const out = await checkTradePrices(cg, "solana", events);
    const byId = new Map(
      out.map((e) => [e.id, e] as const),
    );

    const valid = byId.get("valid");
    expect(valid?.kind === "swap" ? valid.priceCheck?.inside : undefined).toBe(true);

    const nopool = byId.get("nopool");
    expect(nopool?.kind === "swap" ? nopool.priceCheck : undefined).toBeUndefined();

    const missing = byId.get("missing");
    expect(missing?.kind === "swap" ? missing.priceCheck : undefined).toBeUndefined();

    expect(byId.get("move")).toEqual(transfer);

    // Only the valid swap reaches the candle endpoint, and only once.
    expect(calls).toEqual([{ pool: "PoolX", token: BONK }]);
  });
});

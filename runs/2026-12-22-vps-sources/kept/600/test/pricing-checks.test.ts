import { type ChainEvent, D, SOL_MINT } from "@owo/core";
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const OTHER = "Oth3rTokenAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
const noWait = { retries: 3, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("checkTradePrices leaves unchecked events alone", () => {
  it("returns non-swaps and unchecked swaps as the same objects, with no priceCheck key", async () => {
    const minute = 1767348000;
    // Only BONK has a minute candle; OTHER's candle list is empty, so its check is skipped.
    server = await standIn((url) => ({
      json:
        url.searchParams.get("token") === BONK
          ? { data: { attributes: { ohlcv_list: [[minute, 1, 1.1, 0.9, 1, 100]] } } }
          : { data: { attributes: { ohlcv_list: [] } } },
    }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    const swap = (id: string, mint: string, usd: string) => ({
      kind: "swap" as const,
      id,
      sig: id,
      wallet: MAIN,
      time: minute + 20,
      pool: "PoolX",
      sold: {
        mint,
        symbol: "TOK",
        amount: D(10),
        usd: D(usd),
        price: { kind: "trade" as const, ref: id },
      },
      bought: {
        mint: SOL_MINT,
        symbol: "SOL",
        amount: D(1),
        usd: D(usd),
        price: { kind: "trade" as const, ref: id },
      },
    });
    const transfer: ChainEvent = {
      kind: "transfer",
      id: "sigT:sol:0",
      wallet: MAIN,
      time: minute + 5,
      sig: "sigT",
      direction: "out",
      counterparty: "Someone1111111111111111111111111111111111",
      leg: {
        mint: SOL_MINT,
        symbol: "SOL",
        amount: D(1),
        usd: null,
        price: { kind: "missing" },
      },
    };
    const checked = swap("in", BONK, "10.5");
    const skipped = swap("skip", OTHER, "10.5");
    const input: ChainEvent[] = [transfer, checked, skipped];

    const out = await checkTradePrices(cg, "solana", input);

    expect(out).toHaveLength(3);
    expect(out[0]).toBe(transfer);
    expect(out[2]).toBe(skipped);
    expect("priceCheck" in (out[0] as object)).toBe(false);
    expect("priceCheck" in (out[2] as object)).toBe(false);

    const first = out[1];
    if (first?.kind !== "swap") throw new Error("expected a swap");
    expect(first.priceCheck?.inside).toBe(true);
  });
});

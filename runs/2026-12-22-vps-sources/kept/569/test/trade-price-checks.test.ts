import { D, SOL_MINT } from "@owo/core";
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const UNPRICED = "Unpriced1111111111111111111111111111111111";
const noWait = { retries: 3, baseDelayMs: 1, sleep: async () => {} };
const minute = 1767348000;

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

function swap(id: string, soldMint: string, usd: string | null) {
  return {
    kind: "swap" as const,
    id,
    sig: id,
    wallet: MAIN,
    time: minute + 20,
    pool: `Pool-${id}`,
    sold: {
      mint: soldMint,
      symbol: "TKN",
      amount: D(10),
      usd: usd === null ? null : D(usd),
      price: { kind: "trade" as const, ref: id },
    },
    bought: {
      mint: SOL_MINT,
      symbol: "SOL",
      amount: D(1),
      usd: D(10),
      price: { kind: "trade" as const, ref: id },
    },
  };
}

describe("trade price checks select only priced swaps", () => {
  it("checks every priced trade swap and never calls the candle API for a swap with no usd", async () => {
    server = await standIn(() => ({
      json: { data: { attributes: { ohlcv_list: [[minute, 1, 1.1, 0.9, 1, 100]] } } },
    }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    const events = [
      swap("first", BONK, "10.5"),
      swap("unpriced", UNPRICED, null),
      swap("third", BONK, "10.2"),
    ];

    const out = await checkTradePrices(cg, "solana", events, 2);

    const checked = out.map((e) => (e.kind === "swap" ? e.priceCheck !== undefined : undefined));
    expect(checked).toEqual([true, false, true]);
    expect(server.hits).toHaveLength(2);
    expect(server.hits.some((h) => h.query.get("token") === UNPRICED)).toBe(false);
  });
});

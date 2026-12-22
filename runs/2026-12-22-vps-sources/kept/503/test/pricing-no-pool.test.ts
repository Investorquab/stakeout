import { D, SOL_MINT, type SwapEvent } from "@owo/core";
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { fillSwapPrices } from "../src/pricing";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const NOMKT = "NoMarket11111111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("fillSwapPrices with no pool", () => {
  it("returns a pool-less swap with an unpriced leg unchanged and makes no market lookup", async () => {
    server = await standIn(() => ({ json: { data: [] } }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    const swap: SwapEvent = {
      kind: "swap",
      id: "nopool",
      sig: "nopool",
      wallet: MAIN,
      time: 1767348020,
      sold: {
        mint: NOMKT,
        symbol: "NOMKT",
        amount: D(10),
        usd: null,
        price: { kind: "missing" },
      },
      bought: {
        mint: SOL_MINT,
        symbol: "SOL",
        amount: D(1),
        usd: D(20),
        price: { kind: "trade", ref: "nopool" },
      },
    };
    const out = await fillSwapPrices(cg, "solana", [swap]);
    expect(out).toHaveLength(1);
    expect(out[0]).toBe(swap);
    expect(out[0]).toEqual(swap);
    expect(out[0]?.kind === "swap" && out[0].sold.usd).toBeNull();
    expect(out[0]?.kind === "swap" && out[0].sold.price).toEqual({ kind: "missing" });
    expect(server.hits).toHaveLength(0);
  });
});

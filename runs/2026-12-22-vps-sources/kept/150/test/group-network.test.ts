import { afterEach, describe, expect, it, vi } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { eventsFor } from "../src/group";
import { fixture, type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  vi.restoreAllMocks();
});

describe("network used when pricing a group", () => {
  it("defaults to solana for token names and candle lookups when no network is given", async () => {
    server = await standIn((url) => {
      if (url.pathname.includes("/tokens/multi/"))
        return {
          json: {
            data: [{ id: "u", attributes: { address: USDC, name: "USD Coin", symbol: "USDC", decimals: 6 } }],
          },
        };
      if (url.pathname.includes("/ohlcv/minute")) return { json: fixture("ohlcv.json") };
      return { status: 404, json: {} };
    });
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    const tokensSpy = vi.spyOn(cg, "tokens");
    const candlesSpy = vi.spyOn(cg, "poolMinuteCandles");
    const raw = [
      {
        address: MAIN,
        trades: [
          ...(fixture("trades-page1.json") as { data: never[] }).data,
          ...(fixture("trades-page2.json") as { data: never[] }).data,
        ],
        transfers: (fixture("transfers.json") as { data: never[] }).data,
        sol: [],
        solComplete: true,
      },
    ];

    await eventsFor(cg, raw);

    expect(tokensSpy).toHaveBeenCalled();
    expect(tokensSpy.mock.calls.every((args) => args[0] === "solana")).toBe(true);
    expect(candlesSpy).toHaveBeenCalled();
    expect(candlesSpy.mock.calls.every((args) => args[0] === "solana")).toBe(true);
  });
});

import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { eventsFor } from "../src/group";
import { fixture, type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
});

describe("eventsFor returns only event objects", () => {
  it("every returned element is an object with a string kind", async () => {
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
    const events = await eventsFor(cg, raw);
    expect(events.length).toBeGreaterThan(0);
    for (const e of events) {
      expect(typeof e).toBe("object");
      expect(e).not.toBeNull();
      expect(typeof e.kind).toBe("string");
    }
    expect(events.every((e) => typeof e === "object" && e !== null && "kind" in e)).toBe(true);
    expect(events.filter((e) => e.kind === "swap")).toHaveLength(2);
    expect(events.filter((e) => e.kind === "transfer")).toHaveLength(1);
  });
});

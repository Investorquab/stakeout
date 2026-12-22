import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { noMarketEvidence } from "../src/pricing";
import { type StandIn, standIn } from "./stand-in";

const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const TOP = "TopPool11111111111111111111111111111111111";
const noWait = { retries: 3, baseDelayMs: 1, sleep: async () => {} };
const time = 1767348030;
const minute = time - (time % 60);

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

/** A stand-in where the token lists one pool and its minute candles are the given rows. */
async function withCandles(rows: number[][]): Promise<CoinGecko> {
  server = await standIn((url) => {
    if (url.pathname.includes("/tokens/") && url.pathname.endsWith("/pools")) {
      return { json: { data: [{ id: "p", attributes: { address: TOP } }] } };
    }
    if (url.pathname.includes("/ohlcv/minute")) {
      return { json: { data: { attributes: { ohlcv_list: rows } } } };
    }
    return { status: 404, json: {} };
  });
  return new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
}

describe("noMarketEvidence volume check", () => {
  it("reports no market when candles in the window all have zero volume", async () => {
    // Candles inside the window (after time - 60_000) that traded nothing.
    const cg = await withCandles([
      [minute, 1, 1, 1, 1, 0],
      [minute - 60, 1, 1, 1, 1, 0],
    ]);
    await expect(noMarketEvidence(cg, "solana", BONK, time)).resolves.toEqual({
      pool: TOP,
      evidence: "no trades in its deepest pool in the 1,000 minutes before",
    });
  });

  it("finds a market when at least one candle in the window has volume", async () => {
    const cg = await withCandles([
      [minute, 1, 1, 1, 1, 0],
      [minute - 60, 1, 1, 1, 1, 25],
    ]);
    await expect(noMarketEvidence(cg, "solana", BONK, time)).resolves.toBeNull();
  });
});

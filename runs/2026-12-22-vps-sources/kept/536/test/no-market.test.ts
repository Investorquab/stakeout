import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko, type Candle } from "../src/coingecko";
import { noMarketEvidence } from "../src/pricing";
import { type StandIn, standIn } from "./stand-in";

const MINT = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const POOL = "PoolBonkUsdc111111111111111111111111111111";
const noWait = { retries: 3, baseDelayMs: 1, sleep: async () => {} };
const time = 1767348030;
const minute = time - (time % 60);

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

async function serve(candles: Candle[]): Promise<CoinGecko> {
  server = await standIn((url) =>
    url.pathname.endsWith("/pools")
      ? { json: { data: [{ id: "p", attributes: { address: POOL } }] } }
      : { json: { data: { attributes: { ohlcv_list: candles } } } },
  );
  return new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
}

describe("noMarketEvidence on the deepest pool's candles", () => {
  it("reports a market (null) when an in-window candle has volume", async () => {
    const cg = await serve([[minute, 1, 1, 1, 1, 5]]);
    await expect(noMarketEvidence(cg, "solana", MINT, time)).resolves.toBeNull();
  });

  it("reports evidence when every in-window candle has zero volume", async () => {
    const cg = await serve([[minute, 1, 1, 1, 1, 0]]);
    await expect(noMarketEvidence(cg, "solana", MINT, time)).resolves.toEqual({
      pool: POOL,
      evidence: "no trades in its deepest pool in the 1,000 minutes before",
    });
  });

  it("reports evidence when no candle falls inside the window", async () => {
    const cg = await serve([[time - 60_000 - 60, 1, 1, 1, 1, 9]]);
    await expect(noMarketEvidence(cg, "solana", MINT, time)).resolves.toEqual({
      pool: POOL,
      evidence: "no trades in its deepest pool in the 1,000 minutes before",
    });
  });
});

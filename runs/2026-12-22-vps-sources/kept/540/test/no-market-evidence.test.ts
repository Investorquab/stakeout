import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { noMarketEvidence } from "../src/pricing";
import { type StandIn, standIn } from "./stand-in";

const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const POOL = "TradedPool11111111111111111111111111111111";
const noWait = { retries: 3, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("noMarketEvidence", () => {
  it("resolves null when the deepest pool traded in the 60s window before the time", async () => {
    const time = 1767348000;
    // A one-minute candle inside the window (time - 60s, time] with nonzero volume.
    const traded = [[time - 30, 1, 1, 1, 1, 50]];
    server = await standIn((url) =>
      url.pathname.endsWith("/pools") && url.pathname.includes("/tokens/")
        ? { json: { data: [{ id: "p", attributes: { address: POOL } }] } }
        : { json: { data: { attributes: { ohlcv_list: traded } } } },
    );
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    await expect(noMarketEvidence(cg, "solana", BONK, time)).resolves.toBeNull();
    expect(server.hits.some((h) => h.path.endsWith(`/pools/${POOL}/ohlcv/minute`))).toBe(true);
  });
});

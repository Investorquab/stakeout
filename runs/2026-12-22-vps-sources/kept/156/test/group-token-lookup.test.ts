import { afterEach, describe, expect, it } from "vitest";
import { type CgTrade, CoinGecko } from "../src/coingecko";
import { eventsFor } from "../src/group";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const NEW_TOKEN = "NewTok1111111111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
});

describe("token lookup for a group's trades", () => {
  it("asks CoinGecko for the to-token of a trade and names the swap from the answer", async () => {
    server = await standIn((url) => {
      if (url.pathname.includes("/tokens/multi/"))
        return {
          json: {
            data: [
              { id: "u", attributes: { address: USDC, name: "USD Coin", symbol: "USDC", decimals: 6 } },
              { id: "n", attributes: { address: NEW_TOKEN, name: "New Token", symbol: "NEWT", decimals: 5 } },
            ],
          },
        };
      return { status: 404, json: {} };
    });
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    // No transfer rows name either token, so only the tokens lookup can supply symbols.
    const trade: CgTrade = {
      id: "solana_1_sigN_0_1767261600",
      type: "trade",
      attributes: {
        pool_address: "PoolNew111111111111111111111111111111111111",
        block_number: 1,
        block_timestamp: "2026-01-01T10:00:00Z",
        tx_hash: "sigN",
        tx_from_address: MAIN,
        kind: "buy",
        from_token_address: USDC,
        to_token_address: NEW_TOKEN,
        from_token_amount: "100.0",
        to_token_amount: "2500.0",
        price_from_in_usd: "1.0",
        price_to_in_usd: "0.04",
        is_anomalous: false,
      },
    };
    const events = await eventsFor(cg, [
      { address: MAIN, trades: [trade], transfers: [], sol: [], solComplete: true },
    ]);

    const lookups = server.hits.filter((h) => h.path.includes("/tokens/multi/"));
    expect(lookups).toHaveLength(1);
    expect(lookups[0]?.path).toContain(USDC);
    expect(lookups[0]?.path).toContain(NEW_TOKEN);

    const swaps = events.filter((e) => e.kind === "swap");
    expect(swaps).toHaveLength(1);
    const swap = swaps[0];
    expect(swap?.kind === "swap" && swap.sold.symbol).toBe("USDC");
    expect(swap?.kind === "swap" && swap.bought.symbol).toBe("NEWT");
  });
});

import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko, type CgTrade } from "../src/coingecko";
import { eventsFor } from "../src/group";
import type { TokenBook } from "../src/normalize";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const UNKNOWN_FROM = "UnkFromMint1111111111111111111111111111111111";
const KNOWN_TO = "KnownToMint11111111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("pricing a group's swaps whose from token the book does not know", () => {
  it("asks CoinGecko for the from token and names the swap's sold leg from it", async () => {
    server = await standIn((url) => {
      if (url.pathname.includes("/tokens/multi/"))
        return {
          json: {
            data: [
              {
                id: "u",
                attributes: { address: UNKNOWN_FROM, name: "Foo Coin", symbol: "FOO", decimals: 9 },
              },
            ],
          },
        };
      return { status: 404, json: {} };
    });
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    const trade: CgTrade = {
      id: "solana_1_sigX_0_1767261600",
      type: "trade",
      attributes: {
        pool_address: "PoolFooKnown1111111111111111111111111111111111",
        block_number: 1,
        block_timestamp: "2026-01-01T10:00:00Z",
        tx_hash: "sigX",
        tx_from_address: MAIN,
        kind: "buy",
        from_token_address: UNKNOWN_FROM,
        to_token_address: KNOWN_TO,
        from_token_amount: "250.0",
        to_token_amount: "1000.0",
        price_from_in_usd: "0.5",
        price_to_in_usd: "0.125",
        is_anomalous: false,
      },
    };
    const book: TokenBook = new Map([[KNOWN_TO, { symbol: "KNW", decimals: 5 }]]);

    const events = await eventsFor(
      cg,
      [{ address: MAIN, trades: [trade], transfers: [], sol: [], solComplete: true }],
      "solana",
      book,
    );

    // The from token was looked up by its address, and nothing else needed a lookup.
    const lookups = server.hits.filter((h) => h.path.includes("/tokens/multi/"));
    expect(lookups).toHaveLength(1);
    expect(lookups[0]?.path).toContain(UNKNOWN_FROM);
    expect(lookups[0]?.path).not.toContain(KNOWN_TO);

    // The book learned the from token's symbol and decimals from the response.
    expect(book.get(UNKNOWN_FROM)).toEqual({ symbol: "FOO", decimals: 9 });

    // The priced swap's sold leg carries that symbol, not an empty or truncated mint.
    const swaps = events.filter((e) => e.kind === "swap");
    expect(swaps).toHaveLength(1);
    const swap = swaps[0];
    expect(swap?.kind === "swap" && swap.sold.mint).toBe(UNKNOWN_FROM);
    expect(swap?.kind === "swap" && swap.sold.symbol).toBe("FOO");
    expect(swap?.kind === "swap" && swap.bought.symbol).toBe("KNW");
  });
});

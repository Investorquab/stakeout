import { describe, expect, it, vi } from "vitest";
import { CoinGecko, type CgTrade } from "../src/coingecko";
import { eventsFor, type RawWallet } from "../src/group";
import type { TokenBook } from "../src/normalize";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const POOL = "PoolAddr1111111111111111111111111111111111111";

describe("token names for a group", () => {
  it("does not ask CoinGecko for tokens when every mint is already in the book", async () => {
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", fetch: async () => new Response("{}") });
    const tokens = vi.spyOn(cg, "tokens");

    // Both mints are already named in the book passed in, so nothing is unknown.
    const book: TokenBook = new Map([
      [USDC, { symbol: "USDC", decimals: 6 }],
      [BONK, { symbol: "Bonk", decimals: 5 }],
    ]);

    // A priced trade: its swap legs carry trade prices, so no candle lookup is needed either.
    const trade: CgTrade = {
      id: "trade-1",
      type: "trade",
      attributes: {
        pool_address: POOL,
        block_number: 1,
        block_timestamp: "2026-06-01T12:00:00Z",
        tx_hash: "sig-1",
        tx_from_address: MAIN,
        kind: "sell",
        from_token_address: BONK,
        to_token_address: USDC,
        from_token_amount: "1000",
        to_token_amount: "2",
        price_from_in_usd: "0.00001",
        price_to_in_usd: "1",
        is_anomalous: false,
      },
    };
    const raw: RawWallet[] = [
      { address: MAIN, trades: [trade], transfers: [], sol: [], solComplete: true },
    ];

    const events = await eventsFor(cg, raw, "solana", book);

    expect(events.filter((e) => e.kind === "swap")).toHaveLength(1);
    expect(tokens).not.toHaveBeenCalled();
  });
});

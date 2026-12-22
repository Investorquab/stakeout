import { describe, expect, it } from "vitest";
import type { CgTrade, CoinGecko } from "../src/coingecko";
import { eventsFor, type RawWallet } from "../src/group";
import type { TokenBook } from "../src/normalize";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";

describe("token lookups in eventsFor", () => {
  it("asks CoinGecko only for mints the token book does not know, and keeps known entries", async () => {
    const calls: string[][] = [];
    const names: Record<string, string> = { [USDC]: "USDC-FROM-API", [BONK]: "BONK" };
    const cg = {
      tokens: async (_network: string, addresses: string[]) => {
        calls.push([...addresses]);
        return addresses.map((address) => ({
          id: address,
          attributes: { address, name: null, symbol: names[address] ?? null, decimals: 9 },
        }));
      },
      poolMinuteCandles: async () => {
        throw new Error("no candle lookup expected: every leg has a trade price");
      },
    } as unknown as CoinGecko;

    const trade: CgTrade = {
      id: "trade-1",
      type: "trade",
      attributes: {
        pool_address: "Pool1111111111111111111111111111111111111111",
        block_number: 1,
        block_timestamp: "2026-06-01T12:00:00Z",
        tx_hash: "sig-1",
        tx_from_address: MAIN,
        kind: "sell",
        from_token_address: USDC,
        to_token_address: BONK,
        from_token_amount: "10",
        to_token_amount: "1000",
        price_from_in_usd: "1",
        price_to_in_usd: "0.01",
      },
    };
    const raw: RawWallet[] = [
      { address: MAIN, trades: [trade], transfers: [], sol: [], solComplete: true },
    ];
    const book: TokenBook = new Map([[USDC, { symbol: "USDC", decimals: 6 }]]);

    const events = await eventsFor(cg, raw, "solana", book);

    // Only the unknown mint is requested; the pre-seeded USDC is not sent to CoinGecko.
    expect(calls).toEqual([[BONK]]);
    // The pre-seeded entry is unchanged, and the new one was learned from the response.
    expect(book.get(USDC)).toEqual({ symbol: "USDC", decimals: 6 });
    expect(book.get(BONK)).toEqual({ symbol: "BONK", decimals: 9 });
    const swaps = events.filter((e) => e.kind === "swap");
    expect(swaps).toHaveLength(1);
    expect(swaps[0]?.kind === "swap" && swaps[0].sold.symbol).toBe("USDC");
    expect(swaps[0]?.kind === "swap" && swaps[0].bought.symbol).toBe("BONK");
  });
});

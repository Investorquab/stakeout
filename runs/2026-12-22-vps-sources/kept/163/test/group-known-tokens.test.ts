import { describe, expect, it } from "vitest";
import type { CgToken, CgTrade, CgTransfer, CoinGecko } from "../src/coingecko";
import { eventsFor } from "../src/group";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";

/** Stub that records every `tokens` call; any other CoinGecko method would throw (not defined). */
function recordingStub(): { cg: CoinGecko; tokenCalls: string[][] } {
  const tokenCalls: string[][] = [];
  const cg = {
    tokens: async (_network: string, addresses: string[]): Promise<CgToken[]> => {
      tokenCalls.push([...addresses]);
      return [];
    },
  };
  return { cg: cg as unknown as CoinGecko, tokenCalls };
}

describe("token names for a group", () => {
  it("does not ask CoinGecko for tokens the transfers already named", async () => {
    // Both mints of the swap are named by transfer rows, so the TokenBook already knows them.
    const transfers = [
      {
        id: "x1",
        type: "transfer",
        attributes: {
          block_number: 1,
          tx_hash: "transferSig1",
          direction: "in",
          token_address: USDC,
          symbol: "USDC",
          decimals: 6,
          amount_raw: "1000000",
          amount: "1",
          name: "USD Coin",
          from_address: "someone",
          to_address: MAIN,
          block_timestamp: "2026-12-01T00:00:00Z",
        },
      },
      {
        id: "x2",
        type: "transfer",
        attributes: {
          block_number: 2,
          tx_hash: "transferSig2",
          direction: "in",
          token_address: BONK,
          symbol: "Bonk",
          decimals: 5,
          amount_raw: "500000",
          amount: "0.5",
          name: "Bonk",
          from_address: "someone",
          to_address: MAIN,
          block_timestamp: "2026-12-01T00:00:00Z",
        },
      },
    ] as unknown as CgTransfer[];

    const trade = {
      id: "t1",
      type: "trade",
      attributes: {
        pool_address: "pool1",
        block_number: 3,
        block_timestamp: "2026-12-01T00:01:00Z",
        tx_hash: "swapSig1",
        tx_from_address: MAIN,
        kind: "sell",
        from_token_address: USDC,
        to_token_address: BONK,
        from_token_amount: "1000000",
        to_token_amount: "500000",
        price_from_in_usd: "1",
        price_to_in_usd: "2",
      },
    } as unknown as CgTrade;

    const { cg, tokenCalls } = recordingStub();
    const events = await eventsFor(cg, [
      { address: MAIN, trades: [trade], transfers, sol: [], solComplete: true },
    ]);

    // The mutant calls tokens() with an empty list; the real code skips the call entirely.
    expect(tokenCalls).toEqual([]);

    // The events are still built from the seeded book.
    const swaps = events.filter((e) => e.kind === "swap");
    expect(swaps).toHaveLength(1);
    expect(swaps[0]?.kind === "swap" && swaps[0].sold.symbol).toBe("USDC");
    expect(swaps[0]?.kind === "swap" && swaps[0].bought.symbol).toBe("Bonk");
  });
});

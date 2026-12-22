import type { CgTrade, CgTransfer } from "../src/coingecko";
import { CoinGecko } from "../src/coingecko";
import { eventsFor, type RawWallet } from "../src/group";
import type { TokenBook } from "../src/normalize";
import { type StandIn, standIn } from "./stand-in";
import { afterEach, describe, expect, it } from "vitest";

const MAIN = "MainWa11et1111111111111111111111111111111111";
// Mint known only from a transfer row: its symbol and decimals must come from there.
const XMINT = "XTokMint11111111111111111111111111111111111";
// Mint seen only in a trade: CoinGecko has to be asked for it.
const YMINT = "YTokMint22222222222222222222222222222222222";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("token metadata learned from transfer rows", () => {
  it("uses transfer symbol and decimals for a mint and never asks CoinGecko for it", async () => {
    server = await standIn((url) => {
      if (url.pathname.includes("/tokens/multi/")) {
        // If asked about XMINT, answer with a conflicting symbol so the wrong source is visible.
        const data = [
          { id: "y", attributes: { address: YMINT, name: "Y Token", symbol: "YTOK", decimals: 6 } },
          ...(url.pathname.includes(XMINT)
            ? [{ id: "x", attributes: { address: XMINT, name: "Stale", symbol: "STALE", decimals: 0 } }]
            : []),
        ];
        return { json: { data } };
      }
      return { status: 404, json: {} };
    });
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });

    const trade: CgTrade = {
      id: "trade-1",
      type: "trade",
      attributes: {
        pool_address: "Pool1111111111111111111111111111111111111111",
        block_number: 1,
        block_timestamp: "2026-06-01T12:00:00Z",
        tx_hash: "swapSig1",
        tx_from_address: MAIN,
        kind: "sell",
        from_token_address: XMINT,
        to_token_address: YMINT,
        from_token_amount: "1",
        to_token_amount: "2",
        price_from_in_usd: "3",
        price_to_in_usd: "1.5",
        is_anomalous: false,
      },
    };
    const transfer: CgTransfer = {
      id: "transfer-x",
      type: "transfer",
      attributes: {
        block_number: 2,
        tx_hash: "plainSig2",
        direction: "in",
        token_address: XMINT,
        amount_raw: "5000000000",
        amount: null,
        block_timestamp: "2026-06-02T12:00:00Z",
        from_address: "Sender111111111111111111111111111111111111",
        to_address: MAIN,
        name: "X Token",
        symbol: "XTOK",
        decimals: 9,
      },
    };
    const raw: RawWallet[] = [
      { address: MAIN, trades: [trade], transfers: [transfer], sol: [], solComplete: true },
    ];
    const book: TokenBook = new Map();

    const events = await eventsFor(cg, raw, "solana", book);

    // The only tokens request must be for the mint that no transfer row names.
    const requested = server.hits.filter((h) => h.path.includes("/tokens/multi/")).map((h) => h.path);
    expect(requested).toHaveLength(1);
    expect(requested[0]).toContain(YMINT);
    expect(requested[0]).not.toContain(XMINT);

    // Metadata for XMINT comes from the transfer row, symbol and decimals alike.
    expect(book.get(XMINT)).toEqual({ symbol: "XTOK", decimals: 9 });

    const transferEv = events.find((e) => e.kind === "transfer");
    expect(transferEv?.kind === "transfer" && transferEv.leg.symbol).toBe("XTOK");
    expect(transferEv?.kind === "transfer" && transferEv.leg.mint).toBe(XMINT);

    const swap = events.find((e) => e.kind === "swap");
    expect(swap?.kind === "swap" && swap.sold.symbol).toBe("XTOK");
    expect(swap?.kind === "swap" && swap.bought.symbol).toBe("YTOK");
  });
});

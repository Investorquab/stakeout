import { afterEach, describe, expect, it } from "vitest";
import { type CgTrade, type CgTransfer, CoinGecko } from "../src/coingecko";
import { eventsFor, type RawWallet } from "../src/group";
import type { TokenBook } from "../src/normalize";
import { type StandIn, standIn } from "./stand-in";

const A = "WalletA111111111111111111111111111111111111";
const B = "WalletB222222222222222222222222222222222222";
const OUTSIDE = "Outside33333333333333333333333333333333333";
const POOL = "Pool444444444444444444444444444444444444444";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

/** A swap by A that pays 1000 BONK out to `B` inside the same transaction. */
const swapByA: CgTrade = {
  id: "trade-a",
  type: "trade",
  attributes: {
    pool_address: POOL,
    block_number: 1,
    block_timestamp: "2026-06-01T10:00:00Z",
    tx_hash: "SIG1",
    tx_from_address: A,
    kind: "buy",
    from_token_address: USDC,
    to_token_address: BONK,
    from_token_amount: "10",
    to_token_amount: "1000",
    price_from_in_usd: "1",
    price_to_in_usd: "0.00001",
    is_anomalous: false,
  },
};

/** B's record of the pool's payout: BONK coming in from the pool, in A's transaction. */
const deliveryToB: CgTransfer = {
  id: "b-in",
  type: "transfer",
  attributes: {
    block_number: 1,
    tx_hash: "SIG1",
    direction: "in",
    token_address: BONK,
    amount_raw: "1000",
    amount: "1000",
    block_timestamp: "2026-06-01T10:00:00Z",
    from_address: POOL,
    to_address: B,
    name: "Bonk",
    symbol: "BONK",
    decimals: 5,
  },
};

/** B receives USDC from an address outside the group, in an unrelated transaction. */
const fromOutside: CgTransfer = {
  id: "b-ext",
  type: "transfer",
  attributes: {
    block_number: 2,
    tx_hash: "SIG2",
    direction: "in",
    token_address: USDC,
    amount_raw: "5000000",
    amount: "5",
    block_timestamp: "2026-06-02T10:00:00Z",
    from_address: OUTSIDE,
    to_address: B,
    name: "USD Coin",
    symbol: "USDC",
    decimals: 6,
  },
};

const book = (): TokenBook =>
  new Map([
    [USDC, { symbol: "USDC", decimals: 6 }],
    [BONK, { symbol: "BONK", decimals: 5 }],
  ]);

function wallet(address: string, trades: CgTrade[], transfers: CgTransfer[]): RawWallet {
  return { address, trades, transfers, sol: [], solComplete: true };
}

async function noNetwork(): Promise<CoinGecko> {
  // Every leg has a trade price and every mint is in the book, so no call should reach the server.
  server = await standIn(() => ({ status: 404, json: {} }));
  return new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
}

describe("in-group delivery links", () => {
  it("links B's receipt from A's swap to A as a send, when both wallets are in the group", async () => {
    const cg = await noNetwork();
    const events = await eventsFor(
      cg,
      [wallet(A, [swapByA], []), wallet(B, [], [deliveryToB])],
      "solana",
      book(),
    );

    const receipt = events.find((e) => e.id === "b-in");
    expect(receipt?.kind === "transfer" && receipt.counterparty).toBe(A);

    const send = events.find((e) => e.id === "b-in:sent-by-swap");
    expect(send).toMatchObject({ kind: "transfer", wallet: A, direction: "out", counterparty: B, sig: "SIG1" });
    expect(send?.kind === "transfer" && send.leg.mint).toBe(BONK);
    expect(server?.hits).toHaveLength(0);
  });

  it("does not link a receipt whose sender is outside the group", async () => {
    const cg = await noNetwork();
    const events = await eventsFor(cg, [wallet(A, [swapByA], []), wallet(B, [], [fromOutside])], "solana", book());

    const receipt = events.find((e) => e.id === "b-ext");
    expect(receipt?.kind === "transfer" && receipt.counterparty).toBe(OUTSIDE);
    expect(events.some((e) => e.id === "b-ext:sent-by-swap")).toBe(false);
    expect(events.filter((e) => e.kind === "transfer" && e.wallet === A)).toHaveLength(0);
  });
});

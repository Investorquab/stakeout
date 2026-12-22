import { D, SOL_MINT, type TransferEvent } from "@owo/core";
import { describe, expect, it } from "vitest";
import { walletEvents } from "../src/normalize";

const WALLET = "MainWa11et1111111111111111111111111111111111";
const OTHER = "OtherWa11et33333333333333333333333333333333333";
const TOKEN = "TokenMint4444444444444444444444444444444444444";
const SIG = "sigX";

describe("RPC SOL moves for a transaction CoinGecko only reported a non-SOL token for", () => {
  it("keeps the RPC SOL move when the same signature has no SOL transfer and no trade", () => {
    // A non-SOL token transfer under SIG X; no trade exists for SIG X.
    const transfers = [
      {
        id: "tok-x",
        attributes: {
          tx_hash: SIG,
          direction: "in",
          from_address: OTHER,
          to_address: WALLET,
          token_address: TOKEN,
          symbol: "TKN",
          decimals: 6,
          amount: "1",
          amount_raw: "1000000",
          block_timestamp: "2026-12-01T00:00:00Z",
        },
      },
    ] as never;
    // An extra SOL move read from RPC under the same signature.
    const solExtra: TransferEvent = {
      kind: "transfer",
      id: "sol-x",
      wallet: WALLET,
      time: Date.parse("2026-12-01T00:00:00Z") / 1000,
      sig: SIG,
      direction: "in",
      counterparty: OTHER,
      leg: { mint: SOL_MINT, symbol: "SOL", amount: D("0.5"), usd: null, price: { kind: "missing" } },
    };

    const events = walletEvents(WALLET, [], transfers, [solExtra], new Map());

    expect(events.map((e) => e.id)).toContain("tok-x");
    const kept = events.find((e) => e.id === "sol-x");
    expect(kept).toBeDefined();
    expect(kept?.kind === "transfer" && kept.leg.mint).toBe(SOL_MINT);
  });
});

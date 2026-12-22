import { D, SOL_MINT, type TransferEvent } from "@owo/core";
import { describe, expect, it } from "vitest";
import type { CgTransfer } from "../src/coingecko";
import { walletEvents } from "../src/normalize";

const WALLET = "MainWa11et1111111111111111111111111111111111";
const OTHER = "OtherWa11et222222222222222222222222222222222";
const TOKEN = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";

function tokenTransfer(sig: string): CgTransfer {
  return {
    id: `${sig}:tok:0`,
    type: "transfer",
    attributes: {
      block_number: 1,
      tx_hash: sig,
      direction: "out",
      token_address: TOKEN,
      amount_raw: "5000000",
      amount: "5",
      block_timestamp: "2026-12-13T10:00:00Z",
      from_address: WALLET,
      to_address: OTHER,
      name: "Bonk",
      symbol: "BONK",
      decimals: 6,
    },
  };
}

function rpcSolEvent(sig: string): TransferEvent {
  return {
    kind: "transfer",
    id: `${sig}:sol:0`,
    wallet: WALLET,
    time: 1785356261,
    sig,
    direction: "out",
    counterparty: OTHER,
    leg: {
      mint: SOL_MINT,
      symbol: "SOL",
      amount: D("0.5"),
      usd: null,
      price: { kind: "missing" },
    },
  };
}

describe("SOL moves from RPC against CoinGecko transfers", () => {
  it("keeps an RPC SOL move when its signature only has a non-SOL CoinGecko transfer", () => {
    const sig = "sigNonSolOnly";
    const events = walletEvents(WALLET, [], [tokenTransfer(sig)], [rpcSolEvent(sig)], new Map());
    const sol = events.filter((e) => e.kind === "transfer" && e.leg.mint === SOL_MINT);
    expect(sol).toHaveLength(1);
    expect(sol[0]?.sig).toBe(sig);
    expect(events.filter((e) => e.kind === "transfer" && e.leg.mint !== SOL_MINT)).toHaveLength(1);
  });

  it("drops an RPC SOL move when CoinGecko already returned SOL for the same signature", () => {
    const sig = "sigWithSol";
    const solRow: CgTransfer = {
      ...tokenTransfer(sig),
      id: `${sig}:sol:cg`,
      attributes: {
        ...tokenTransfer(sig).attributes,
        token_address: SOL_MINT,
        amount_raw: "500000000",
        amount: "0.5",
        decimals: 9,
        symbol: "SOL",
      },
    };
    const events = walletEvents(WALLET, [], [solRow], [rpcSolEvent(sig)], new Map());
    const sol = events.filter((e) => e.kind === "transfer" && e.leg.mint === SOL_MINT);
    expect(sol).toHaveLength(1);
    expect(sol[0]?.id).toBe(`${sig}:sol:cg`);
  });
});

import { type ChainEvent, D, type TransferEvent } from "@owo/core";
import { describe, expect, it } from "vitest";
import { linkSwapDeliveries } from "../src/normalize";

const A = "WalletA111111111111111111111111111111111111";
const B = "WalletB111111111111111111111111111111111111";
const OUTSIDE = "Outside11111111111111111111111111111111111";
const MINT = "Mint1111111111111111111111111111111111111111";
const SIG = "sig-shared-1";
const group: ReadonlySet<string> = new Set([A, B]);

function transfer(id: string, wallet: string, direction: "in" | "out", counterparty: string, sig = SIG): TransferEvent {
  return {
    kind: "transfer",
    id,
    wallet,
    time: 1,
    sig,
    direction,
    counterparty,
    leg: { mint: MINT, symbol: "TKN", amount: D("5"), usd: null, price: { kind: "missing" } },
  };
}

describe("linkSwapDeliveries with no swap in the signature", () => {
  it("returns an incoming transfer unchanged when another group wallet's outgoing transfer shares its signature", () => {
    // Wallet B receives from outside; wallet A sends to B in the same transaction. No swap is involved,
    // so nothing should be relinked and nothing should throw.
    const events: ChainEvent[] = [transfer("in-b", B, "in", OUTSIDE), transfer("out-a", A, "out", B)];
    let result: ChainEvent[] = [];
    expect(() => {
      result = linkSwapDeliveries(events, group);
    }).not.toThrow();
    expect(result).toEqual(events);
  });

  it("returns the events unchanged when a non-swap event shares the signature but its wallet is outside the group", () => {
    const events: ChainEvent[] = [
      transfer("in-b", B, "in", OUTSIDE),
      transfer("out-stranger", OUTSIDE, "out", B),
    ];
    expect(linkSwapDeliveries(events, group)).toEqual(events);
  });
});

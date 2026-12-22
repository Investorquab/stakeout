import { describe, expect, it } from "vitest";
import type { ChainEvent } from "@owo/core";
import { suggestWallets } from "../src/group";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const WALLET = [{ address: MAIN, label: "Main", proof: "signed" as const }];

const leg = {
  mint: USDC,
  symbol: "USDC",
  amount: {} as never,
  usd: null,
  price: { kind: "missing" as const },
};

const transfer = (counterparty: string, sig: string, i: number, direction: "in" | "out" = "out"): ChainEvent => ({
  kind: "transfer",
  id: `${sig}-${i}`,
  sig,
  wallet: MAIN,
  time: i,
  direction,
  counterparty,
  leg,
});

const swap = (sig: string): ChainEvent => ({
  kind: "swap",
  id: `${sig}-swap`,
  sig,
  wallet: MAIN,
  time: 0,
  sold: leg,
  bought: { ...leg, mint: "Bonk", symbol: "Bonk" },
});

describe("wallet suggestions with swap signatures", () => {
  it("ignores transfers that share a signature with a swap, but counts other transfers", () => {
    const events: ChainEvent[] = [
      swap("S1"),
      // Pool-leg transfers inside a swap transaction, all to the same outside counterparty.
      transfer("Friend", "S1", 1),
      transfer("Friend", "S1", 2, "in"),
      transfer("Friend", "S1", 3),
      // One ordinary transfer to Friend in another transaction: only 1 counts, below minCount.
      transfer("Friend", "T9", 4),
      // Control: a counterparty with 3 transfers under signatures that are not swap signatures.
      transfer("Often", "C1", 5),
      transfer("Often", "C2", 6),
      transfer("Often", "C3", 7, "in"),
    ];
    expect(suggestWallets(WALLET, events)).toEqual([
      { address: "Often", count: 3, sent: 2, received: 1 },
    ]);
  });
});

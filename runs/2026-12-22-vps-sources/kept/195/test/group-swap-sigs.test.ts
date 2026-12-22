import type { ChainEvent, GroupWallet } from "@owo/core";
import { describe, expect, it } from "vitest";
import { suggestWallets } from "../src/group";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const OUTSIDE = "Outside";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const group: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" } as GroupWallet];

const transfer = (sig: string, counterparty: string, direction: "out" | "in"): ChainEvent =>
  ({
    kind: "transfer",
    id: `tr-${sig}-${counterparty}`,
    sig,
    wallet: MAIN,
    time: 1,
    direction,
    counterparty,
    leg: { mint: USDC, symbol: "USDC", amount: {} as never, usd: null, price: { kind: "missing" } },
  }) as unknown as ChainEvent;

const swap = (sig: string): ChainEvent =>
  ({ kind: "swap", id: `sw-${sig}`, sig, wallet: MAIN, time: 1 }) as unknown as ChainEvent;

describe("wallet suggestions exclude pool legs per signature", () => {
  // Outside has two plain transfers (sigs A, B) and one transfer sharing sig S1 with a group swap.
  // The S1 transfer is a pool leg, so it must neither be suggested nor counted.
  const events: ChainEvent[] = [
    swap("S1"),
    transfer("S1", OUTSIDE, "out"),
    transfer("A", OUTSIDE, "out"),
    transfer("B", OUTSIDE, "in"),
  ];

  it("does not suggest a counterparty whose only extra transfer shares a swap's sig", () => {
    // Counted transfers: 2 (A, B). The S1 leg would make 3 if it were wrongly counted.
    expect(suggestWallets(group, events)).toEqual([]);
  });

  it("counts only the non-swap transfers, not the swap-sig transfer", () => {
    expect(suggestWallets(group, events, 2)).toEqual([
      { address: OUTSIDE, count: 2, sent: 1, received: 1 },
    ]);
  });
});

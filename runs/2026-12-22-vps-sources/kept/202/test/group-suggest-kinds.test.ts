import { describe, expect, it } from "vitest";
import type { ChainEvent, GroupWallet } from "@owo/core";
import { suggestWallets } from "../src/group";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const wallets: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];

const leg = {
  mint: USDC,
  symbol: "USDC",
  amount: {} as never,
  usd: null,
  price: { kind: "missing" as const },
};

const transfer = (counterparty: string, direction: "in" | "out", i: number): ChainEvent => ({
  kind: "transfer",
  id: `t${i}`,
  sig: `t${i}`,
  wallet: MAIN,
  time: i,
  direction,
  counterparty,
  leg,
});

// Non-transfer events (income) carry no counterparty in ChainEvent; a stray one
// must still never be suggested as a wallet.
const income = (counterparty: string, i: number): ChainEvent =>
  ({
    kind: "income",
    id: `i${i}`,
    sig: `i${i}`,
    wallet: MAIN,
    time: i,
    incomeType: "staking",
    leg,
    counterparty,
  }) as unknown as ChainEvent;

describe("wallet suggestions ignore non-transfer events", () => {
  it("does not suggest a counterparty seen only on non-transfer events", () => {
    const events = [
      transfer("Payee", "out", 1),
      transfer("Payee", "out", 2),
      transfer("Payee", "out", 3),
      income("Stakey", 4),
      income("Stakey", 5),
      income("Stakey", 6),
    ];
    const result = suggestWallets(wallets, events);
    expect(result.map((s) => s.address)).not.toContain("Stakey");
    expect(result).toEqual([{ address: "Payee", count: 3, sent: 3, received: 0 }]);
  });
});

import { describe, expect, it } from "vitest";
import { suggestWallets } from "../src/group";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

const transfer = (counterparty: string, i: number, direction: "out" | "in" = "out") => ({
  kind: "transfer" as const,
  id: `t${counterparty}${i}`,
  sig: `t${counterparty}${i}`,
  wallet: MAIN,
  time: i,
  direction,
  counterparty,
  leg: {
    mint: USDC,
    symbol: "USDC",
    amount: {} as never,
    usd: null,
    price: { kind: "missing" as const },
  },
});

describe("wallet suggestions ordering", () => {
  it("orders suggestions by count, highest first, regardless of first-seen order", () => {
    // AddrA is seen first but has fewer transfers than AddrB.
    const events = [
      ...[1, 2, 3].map((i) => transfer("AddrA", i)),
      ...[4, 5, 6, 7, 8].map((i) => transfer("AddrB", i, "in")),
    ];
    const result = suggestWallets([{ address: MAIN, label: "Main", proof: "signed" }], events);

    expect(result.map((s) => s.address)).toEqual(["AddrB", "AddrA"]);
    expect(result).toEqual([
      { address: "AddrB", count: 5, sent: 0, received: 5 },
      { address: "AddrA", count: 3, sent: 3, received: 0 },
    ]);
    for (let i = 1; i < result.length; i++) {
      expect(result[i - 1].count).toBeGreaterThanOrEqual(result[i].count);
    }
  });
});

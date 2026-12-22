import { describe, expect, it } from "vitest";
import { suggestWallets } from "../src/group";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

const tr = (counterparty: string, i: number) => ({
  kind: "transfer" as const,
  id: `t${i}`,
  sig: `t${i}`,
  wallet: MAIN,
  time: i,
  direction: "out" as const,
  counterparty,
  leg: {
    mint: USDC,
    symbol: "USDC",
    amount: {} as never,
    usd: null,
    price: { kind: "missing" as const },
  },
});

describe("wallet suggestion order", () => {
  it("orders suggestions by count descending, whatever the insertion order", () => {
    // Insertion order is ascending by count: A (3), then B (5), then C (4).
    const events = [
      ...[1, 2, 3].map((i) => tr("A", i)),
      ...[4, 5, 6, 7, 8].map((i) => tr("B", i)),
      ...[9, 10, 11, 12].map((i) => tr("C", i)),
    ];
    const result = suggestWallets([{ address: MAIN, label: "Main", proof: "signed" }], events);
    expect(result.map((s) => s.address)).toEqual(["B", "C", "A"]);
    expect(result.map((s) => s.count)).toEqual([5, 4, 3]);
    for (let i = 1; i < result.length; i++) {
      expect(result[i - 1]!.count).toBeGreaterThanOrEqual(result[i]!.count);
    }
  });
});

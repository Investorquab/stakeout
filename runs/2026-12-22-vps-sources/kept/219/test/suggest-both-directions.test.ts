import { describe, expect, it } from "vitest";
import { suggestWallets } from "../src/group";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

describe("wallet suggestions counting both directions", () => {
  it("counts sent and received transfers to one counterparty as their sum", () => {
    const tr = (counterparty: string, direction: "out" | "in", i: number) => ({
      kind: "transfer" as const,
      id: `t${i}`,
      sig: `t${i}`,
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
    const events = [
      tr("Both", "out", 1),
      tr("Both", "out", 2),
      tr("Both", "in", 3),
      tr("Both", "in", 4),
    ];
    const result = suggestWallets([{ address: MAIN, label: "Main", proof: "signed" }], events, 3);
    expect(result.map((s) => s.address)).toEqual(["Both"]);
    expect(result[0]?.count).toBe(4);
    expect(result).toEqual([{ address: "Both", count: 4, sent: 2, received: 2 }]);
  });
});

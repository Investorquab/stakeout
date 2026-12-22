import { describe, expect, it } from "vitest";
import { suggestWallets } from "../src/group";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

const tr = (counterparty: string, i: number, direction: "in" | "out") => ({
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

describe("wallet suggestions direction counts", () => {
  it("counts incoming transfers as received and only outgoing ones as sent", () => {
    const events = [
      // Only pays the group: received 4, sent 0.
      ...[1, 2, 3, 4].map((i) => tr("Payer", i, "in")),
      // Mixed: 2 outgoing and 3 incoming: sent 2, received 3.
      ...[5, 6].map((i) => tr("Mixed", i, "out")),
      ...[7, 8, 9].map((i) => tr("Mixed", i, "in")),
      // Only paid by the group: sent 3, received 0.
      ...[10, 11, 12].map((i) => tr("Outbound", i, "out")),
    ];
    const result = suggestWallets([{ address: MAIN, label: "Main", proof: "signed" }], events);

    expect(result).toEqual([
      { address: "Mixed", count: 5, sent: 2, received: 3 },
      { address: "Payer", count: 4, sent: 0, received: 4 },
      { address: "Outbound", count: 3, sent: 3, received: 0 },
    ]);
    for (const s of result) expect(s.count).toBe(s.sent + s.received);
  });
});

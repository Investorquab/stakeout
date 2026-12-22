import { describe, expect, it } from "vitest";
import { suggestWallets } from "../src/group";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

const tr = (counterparty: string, i: number) => ({
  kind: "transfer" as const,
  id: `t${counterparty}${i}`,
  sig: `t${counterparty}${i}`,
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

const group = [{ address: MAIN, label: "Main", proof: "signed" }] as const;

describe("wallet suggestion threshold", () => {
  it("includes a counterparty with exactly the default minCount (3) transfers", () => {
    const events = [1, 2, 3].map((i) => tr("Exact", i));
    expect(suggestWallets([...group], events)).toEqual([
      { address: "Exact", count: 3, sent: 3, received: 0 },
    ]);
  });

  it("includes a counterparty with exactly an explicit minCount", () => {
    const events = [1, 2].map((i) => tr("Exact", i));
    expect(suggestWallets([...group], events, 2)).toEqual([
      { address: "Exact", count: 2, sent: 2, received: 0 },
    ]);
  });

  it("excludes a counterparty with one transfer below minCount", () => {
    const events = [1, 2].map((i) => tr("Short", i));
    expect(suggestWallets([...group], events)).toEqual([]);
  });
});

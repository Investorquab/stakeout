import { describe, expect, it } from "vitest";
import { suggestWallets } from "../src/group";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const POOL = "Pool1111111111111111111111111111111111111111";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

const leg = { mint: USDC, symbol: "USDC", amount: {} as never, usd: null, price: { kind: "missing" as const } };

const transfer = (counterparty: string, sig: string, i: number) => ({
  kind: "transfer" as const,
  id: `${sig}-${i}`,
  sig,
  wallet: MAIN,
  time: i,
  direction: "out" as const,
  counterparty,
  leg,
});

const swap = (sig: string) => ({
  kind: "swap" as const,
  id: `swap-${sig}`,
  sig,
  wallet: MAIN,
  time: 0,
  sold: leg,
  bought: leg,
});

describe("wallet suggestions and swap legs", () => {
  it("ignores transfers whose sig belongs to a swap, but still counts transfers with other sigs", () => {
    const events = [
      swap("s1"),
      // Three transfers to POOL share the swap's sig: they are pool legs, so POOL must not be suggested.
      transfer(POOL, "s1", 1),
      transfer(POOL, "s1", 2),
      transfer(POOL, "s1", 3),
      // Three transfers to a person with sigs matching no swap: still counted.
      transfer("Person", "p1", 4),
      transfer("Person", "p2", 5),
      transfer("Person", "p3", 6),
    ];
    expect(suggestWallets([{ address: MAIN, label: "Main", proof: "signed" }], events)).toEqual([
      { address: "Person", count: 3, sent: 3, received: 0 },
    ]);
  });
});

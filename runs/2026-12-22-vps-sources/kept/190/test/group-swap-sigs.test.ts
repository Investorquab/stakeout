import { describe, expect, it } from "vitest";
import { suggestWallets } from "../src/group";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const POOL = "PoolWa11et11111111111111111111111111111111";
const PERSON = "PersonWa11et1111111111111111111111111111111";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

const leg = { mint: USDC, symbol: "USDC", amount: {} as never, usd: null, price: { kind: "missing" as const } };

const swap = (sig: string) => ({
  kind: "swap" as const,
  id: `${sig}-swap`,
  sig,
  wallet: MAIN,
  time: 1,
  sold: leg,
  bought: leg,
});

const transfer = (sig: string, counterparty: string, i: number) => ({
  kind: "transfer" as const,
  id: `${sig}-${i}`,
  sig,
  wallet: MAIN,
  time: i,
  direction: "out" as const,
  counterparty,
  leg,
});

describe("wallet suggestions skip transfers inside the group's swaps", () => {
  it("drops a counterparty whose transfers share a swap's sig, but keeps one with a different sig", () => {
    // Pool transfers ride on the same tx as a group swap: pool legs, not a person.
    const poolLegs = [1, 2, 3].map((i) => transfer("swap-sig", POOL, i));
    // Comparable transfers with their own sigs: a real counterparty meeting minCount.
    const person = [4, 5, 6].map((i) => transfer(`plain-${i}`, PERSON, i));
    const events = [swap("swap-sig"), ...poolLegs, ...person];

    const suggested = suggestWallets([{ address: MAIN, label: "Main", proof: "signed" }], events);

    expect(suggested.map((s) => s.address)).not.toContain(POOL);
    expect(suggested).toEqual([{ address: PERSON, count: 3, sent: 3, received: 0 }]);
  });
});

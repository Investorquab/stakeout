import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import type { GroupWallet } from "../src/types";
import { BONK, leg, MAIN, opening, swap, USDC } from "./build";

const wallets: GroupWallet[] = [
  { address: MAIN, label: "Main", proof: "signed" },
];

describe("event order before FIFO", () => {
  // Input is deliberately out of order: the sale comes first, and the two buys share a time
  // with their ids in reverse lexical order. Oldest first, ties broken by id: "a-first" is
  // processed before "b-second", and both before the sale.
  const sale = {
    ...swap(
      MAIN,
      "2026-02-01T10:00:00Z",
      leg(BONK, "10", "300"),
      leg(USDC, "300", "300"),
    ),
    id: "sale",
    sig: "sale",
  };
  const bSecond = {
    ...swap(
      MAIN,
      "2026-01-01T10:00:00Z",
      leg(USDC, "200", "200"),
      leg(BONK, "10", "200"),
    ),
    id: "b-second",
    sig: "b-second",
  };
  const aFirst = {
    ...swap(
      MAIN,
      "2026-01-01T10:00:00Z",
      leg(USDC, "100", "100"),
      leg(BONK, "10", "100"),
    ),
    id: "a-first",
    sig: "a-first",
  };

  it("processes events oldest first, with same-time ties broken by id", () => {
    const r = readLedger({
      wallets,
      events: [sale, bSecond, aFirst],
      opening: [opening(MAIN, USDC, "300", "300")],
    });
    expect(r.disposals.map((d) => d.eventId)).toEqual([
      "a-first",
      "b-second",
      "sale",
    ]);
  });

  it("consumes the lot bought first by time, then id, for FIFO", () => {
    const r = readLedger({
      wallets,
      events: [sale, bSecond, aFirst],
      opening: [opening(MAIN, USDC, "300", "300")],
    });
    const disposal = r.disposals.find((d) => d.eventId === "sale");
    expect(disposal?.costStatus).toBe("known");
    expect(disposal?.costUsd.toString()).toBe("100");
    expect(disposal?.gainUsd?.toString()).toBe("200");
    expect(disposal?.slices.map((s) => s.lotId)).toEqual([`a-first:${BONK}`]);
    // The $200 lot from "b-second" is the one left over.
    const left = r.lotsLeft.find((l) => l.mint === BONK);
    expect(left?.eventId).toBe("b-second");
    expect(left?.costUsd?.toString()).toBe("200");
  });
});

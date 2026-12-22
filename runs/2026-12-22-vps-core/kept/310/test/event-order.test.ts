import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import type { GroupWallet } from "../src/types";
import { BONK, leg, MAIN, opening, swap, USDC } from "./build";

const wallets: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];

/** Same event as the builder makes, with a chosen id (the builder's ids are a counter). */
const named = <T extends { id: string; sig: string }>(id: string, e: T): T => ({ ...e, id, sig: id });

describe("ledger event order", () => {
  it("processes events by time even when they are given out of time order", () => {
    // Two buys of 10 BONK, at $100 then $200, and a sale of 15 BONK for $450.
    // Given latest first. Oldest-first (FIFO) order is buy-early, buy-late, sell:
    // cost 10 at $10 + 5 at $20 = $200, gain $250.
    const r = readLedger({
      wallets,
      opening: [opening(MAIN, USDC, "300", "300")],
      events: [
        named("sell", swap(MAIN, "2026-04-01T10:00:00Z", leg(BONK, "15", "450"), leg(USDC, "450", "450"))),
        named("buy-late", swap(MAIN, "2026-03-01T10:00:00Z", leg(USDC, "200", "200"), leg(BONK, "10", "200"))),
        named("buy-early", swap(MAIN, "2026-02-01T10:00:00Z", leg(USDC, "100", "100"), leg(BONK, "10", "100"))),
      ],
    });
    const sale = r.disposals.find((d) => d.mint === BONK);
    expect(sale?.eventId).toBe("sell");
    expect(sale?.costStatus).toBe("known");
    expect(sale?.costUsd.toString()).toBe("200");
    expect(sale?.gainUsd?.toString()).toBe("250");
    expect(sale?.slices.map((s) => s.qty.toString())).toEqual(["10", "5"]);
    expect(sale?.slices[0]?.lotId?.startsWith("buy-early:")).toBe(true);
    expect(sale?.slices[1]?.lotId?.startsWith("buy-late:")).toBe(true);
  });

  it("breaks a tie in time by ascending event id, whatever order they are given in", () => {
    // Two buys at the same second: buy-a at $100, buy-b at $200, for 10 BONK each.
    // Given buy-b first. Ascending id puts buy-a first, so selling 10 later costs $100.
    const same = "2026-02-01T10:00:00Z";
    const r = readLedger({
      wallets,
      opening: [opening(MAIN, USDC, "300", "300")],
      events: [
        named("buy-b", swap(MAIN, same, leg(USDC, "200", "200"), leg(BONK, "10", "200"))),
        named("buy-a", swap(MAIN, same, leg(USDC, "100", "100"), leg(BONK, "10", "100"))),
        named("sell", swap(MAIN, "2026-03-01T10:00:00Z", leg(BONK, "10", "150"), leg(USDC, "150", "150"))),
      ],
    });
    const sale = r.disposals.find((d) => d.mint === BONK);
    expect(sale?.costUsd.toString()).toBe("100");
    expect(sale?.gainUsd?.toString()).toBe("50");
    expect(sale?.slices[0]?.lotId?.startsWith("buy-a:")).toBe(true);
  });
});

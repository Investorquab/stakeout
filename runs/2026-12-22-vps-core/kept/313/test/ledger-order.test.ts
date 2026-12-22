import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { BONK, leg, MAIN, opening, swap, USDC } from "./build";

describe("event order before FIFO", () => {
  it("sorts a newer-first input into chronological order and consumes the oldest lot first", () => {
    // Two buys of BONK, with the newer one listed first in the input, then one sale.
    const older = swap(MAIN, "2026-02-01T10:00:00Z", leg(USDC, "100", "100"), leg(BONK, "10", "100"));
    const newer = swap(MAIN, "2026-03-01T10:00:00Z", leg(USDC, "200", "200"), leg(BONK, "10", "200"));
    const sale = swap(MAIN, "2026-04-01T10:00:00Z", leg(BONK, "10", "450"), leg(USDC, "450", "450"));

    const r = readLedger({
      wallets: [{ address: MAIN, label: "Main", proof: "signed" }],
      events: [newer, older, sale],
      opening: [opening(MAIN, USDC, "300", "300")],
    });

    // Disposals follow the time order, not the input order.
    expect(r.disposals.map((d) => d.eventId)).toEqual([older.id, newer.id, sale.id]);

    // FIFO: the sale of 10 BONK takes the older lot, cost $100, gain $350.
    const bonkSale = r.disposals.find((d) => d.eventId === sale.id);
    expect(bonkSale?.costUsd.toString()).toBe("100");
    expect(bonkSale?.gainUsd?.toString()).toBe("350");
    expect(bonkSale?.slices[0]?.acquiredAt).toBe(older.time);
  });
});

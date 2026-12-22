import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { BONK, leg, MAIN, opening, swap, t, USDC } from "./build";

describe("ledger event order", () => {
  it("takes the oldest lot first when events are listed out of time order", () => {
    // Input lists the March buy and the April sale before the February buy.
    // Chronological FIFO: 10 BONK at $10 (Feb) and 5 at $20 (Mar) = $200 cost, gain $250.
    const events = [
      { ...swap(MAIN, "2026-03-01T10:00:00Z", leg(USDC, "200", "200"), leg(BONK, "10", "200")), id: "buy-mar" },
      { ...swap(MAIN, "2026-02-01T10:00:00Z", leg(USDC, "100", "100"), leg(BONK, "10", "100")), id: "buy-feb" },
      { ...swap(MAIN, "2026-04-01T10:00:00Z", leg(BONK, "15", "450"), leg(USDC, "450", "450")), id: "sell-apr" },
    ];
    const r = readLedger({
      wallets: [{ address: MAIN, label: "Main", proof: "signed" }],
      events,
      opening: [opening(MAIN, USDC, "300", "300")],
    });

    expect(r.disposals.map((d) => d.eventId)).toEqual(["buy-feb", "buy-mar", "sell-apr"]);
    const sale = r.disposals.find((d) => d.eventId === "sell-apr");
    expect(sale?.costUsd.toString()).toBe("200");
    expect(sale?.gainUsd?.toString()).toBe("250");
    expect(sale?.costStatus).toBe("known");
    expect(sale?.slices.map((s) => s.qty.toString())).toEqual(["10", "5"]);
    expect(sale?.slices[0]?.lotId).toBe(`buy-feb:${BONK}`);
    expect(sale?.slices[0]?.acquiredAt).toBe(t("2026-02-01T10:00:00Z"));
    expect(sale?.slices[1]?.acquiredAt).toBe(t("2026-03-01T10:00:00Z"));
    // 5 BONK remain from the March lot at $100.
    const left = r.lotsLeft.find((l) => l.mint === BONK);
    expect(left?.qty.toString()).toBe("5");
    expect(left?.costUsd?.toString()).toBe("100");
  });

  it("breaks a same-time tie by event id before taking lots", () => {
    // Two buys at the same second, listed in reverse id order: "a-buy" ($10 each) is older by id.
    // Selling 10 must take a-buy's lot: cost $10, gain $90.
    const events = [
      { ...swap(MAIN, "2026-01-10T00:00:00Z", leg(USDC, "20", "20"), leg(BONK, "10", "20")), id: "b-buy" },
      { ...swap(MAIN, "2026-01-10T00:00:00Z", leg(USDC, "10", "10"), leg(BONK, "10", "10")), id: "a-buy" },
      { ...swap(MAIN, "2026-01-20T00:00:00Z", leg(BONK, "10", "100"), leg(USDC, "100", "100")), id: "sell" },
    ];
    const r = readLedger({
      wallets: [{ address: MAIN, label: "Main", proof: "signed" }],
      events,
      opening: [opening(MAIN, USDC, "100", "100")],
    });

    const sale = r.disposals.find((d) => d.eventId === "sell");
    expect(sale?.costUsd.toString()).toBe("10");
    expect(sale?.gainUsd?.toString()).toBe("90");
    expect(sale?.slices[0]?.lotId).toBe(`a-buy:${BONK}`);
  });
});

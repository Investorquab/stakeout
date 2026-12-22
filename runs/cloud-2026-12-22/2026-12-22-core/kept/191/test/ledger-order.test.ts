import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import type { ChainEvent } from "../src/types";
import { BONK, leg, MAIN, STRANGER, swap, t, USDC } from "./build";

const signed = [{ address: MAIN, label: "Main", proof: "signed" as const }];

// Two buys of 10 BONK ($10 and $30), a sale of 10 for $50, then 5 sent out for nothing.
const buyOld = swap(MAIN, "2026-01-10T00:00:00Z", leg(USDC, "10", "10"), leg(BONK, "10", "10"));
const buyNew = swap(MAIN, "2026-03-10T00:00:00Z", leg(USDC, "30", "30"), leg(BONK, "10", "30"));
const sale = swap(MAIN, "2026-04-10T00:00:00Z", leg(BONK, "10", "50"), leg(USDC, "50", "50"));
const sendOut: ChainEvent = {
  kind: "transfer",
  id: "out-1:out",
  sig: "out-1",
  wallet: MAIN,
  time: t("2026-05-01T00:00:00Z"),
  direction: "out",
  counterparty: STRANGER,
  leg: leg(BONK, "5", "0"),
};

const sortedEvents: ChainEvent[] = [buyOld, buyNew, sale, sendOut];
const shuffledEvents: ChainEvent[] = [sale, sendOut, buyNew, buyOld];

describe("event order does not change FIFO", () => {
  it("takes the oldest lot first when events are listed out of time order", () => {
    const r = readLedger({ wallets: signed, events: shuffledEvents });
    const disposal = r.disposals.find((d) => d.mint === BONK);
    expect(disposal?.costUsd.toString()).toBe("10");
    expect(disposal?.costStatus).toBe("known");
    expect(disposal?.gainUsd?.toString()).toBe("40");
    expect(disposal?.slices.map((s) => s.acquiredAt)).toEqual([t("2026-01-10T00:00:00Z")]);

    const outflow = r.outflows.find((o) => o.mint === BONK);
    expect(outflow?.slices.map((s) => s.costUsd?.toString())).toEqual(["15"]);
    expect(outflow?.slices.map((s) => s.acquiredAt)).toEqual([t("2026-03-10T00:00:00Z")]);

    const left = r.lotsLeft.find((l) => l.mint === BONK);
    expect(left?.qty.toString()).toBe("5");
    expect(left?.costUsd?.toString()).toBe("15");
  });

  it("reports the same disposals, outflows and lots left as the same events in sorted order", () => {
    const shuffled = readLedger({ wallets: signed, events: shuffledEvents });
    const sorted = readLedger({ wallets: signed, events: sortedEvents });
    expect(JSON.stringify(shuffled.disposals)).toBe(JSON.stringify(sorted.disposals));
    expect(JSON.stringify(shuffled.outflows)).toBe(JSON.stringify(sorted.outflows));
    expect(JSON.stringify(shuffled.lotsLeft)).toBe(JSON.stringify(sorted.lotsLeft));
  });
});

describe("equal timestamps fall back to the event id", () => {
  const at = "2026-02-01T00:00:00Z";

  it("orders a buy and a sale at the same second by id, so the buy comes first", () => {
    // Same second; "a-buy" sorts before "b-sell", so the buy is applied first even though
    // the sale is listed first.
    const buy = { ...swap(MAIN, at, leg(USDC, "10", "10"), leg(BONK, "10", "10")), id: "a-buy", sig: "a-buy" };
    const sell = { ...swap(MAIN, at, leg(BONK, "10", "25"), leg(USDC, "25", "25")), id: "b-sell", sig: "b-sell" };
    const r = readLedger({ wallets: signed, events: [sell, buy] });
    const disposal = r.disposals.find((d) => d.eventId === "b-sell");
    expect(disposal?.costStatus).toBe("known");
    expect(disposal?.costUsd.toString()).toBe("10");
    expect(disposal?.gainUsd?.toString()).toBe("15");
  });

  it("applies the sale first when its id sorts before the buy at the same second", () => {
    // Reversed ids: "a-sell" < "b-buy", so the sale comes first and finds no lot.
    const buy = { ...swap(MAIN, at, leg(USDC, "10", "10"), leg(BONK, "10", "10")), id: "b-buy", sig: "b-buy" };
    const sell = { ...swap(MAIN, at, leg(BONK, "10", "25"), leg(USDC, "25", "25")), id: "a-sell", sig: "a-sell" };
    const r = readLedger({ wallets: signed, events: [buy, sell] });
    const disposal = r.disposals.find((d) => d.eventId === "a-sell");
    expect(disposal?.costStatus).toBe("unknown");
    expect(disposal?.unknownQty.toString()).toBe("10");
  });
});

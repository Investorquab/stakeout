import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import type { GroupWallet } from "../src/types";
import { BONK, BOT, leg, MAIN, opening, swap, t, USDC } from "./build";

const signed = (address: string): GroupWallet => ({ address, label: address, proof: "signed" });

describe("events are read in time order, whatever order they are given in", () => {
  it("FIFO takes the earliest lot first when a later purchase is listed first", () => {
    // Listed out of order: the 1 Mar purchase ($200) comes before the 1 Feb purchase ($100).
    // The earliest lot is the 1 Feb one, so selling 10 BONK for $300 costs $100 and gains $200.
    const events = [
      swap(MAIN, "2026-03-01T10:00:00Z", leg(USDC, "200", "200"), leg(BONK, "10", "200")),
      swap(MAIN, "2026-02-01T10:00:00Z", leg(USDC, "100", "100"), leg(BONK, "10", "100")),
      swap(MAIN, "2026-04-01T10:00:00Z", leg(BONK, "10", "300"), leg(USDC, "300", "300")),
    ];
    const r = readLedger({
      wallets: [signed(MAIN)],
      events,
      opening: [opening(MAIN, USDC, "300", "300")],
    });
    const sale = r.disposals.find((d) => d.mint === BONK);
    expect(sale?.costUsd.toString()).toBe("100");
    expect(sale?.gainUsd?.toString()).toBe("200");
    expect(sale?.slices[0]?.acquiredAt).toBe(t("2026-02-01T10:00:00Z"));
  });

  it("FIFO breaks an equal-time tie by event id, whatever the input order", () => {
    // Two purchases at the same second. By id, "a-buy" ($200) comes before "z-buy" ($100),
    // so the sale of 10 BONK for $300 costs $200 and gains $100 in either input order.
    const zBuy = {
      ...swap(MAIN, "2026-02-01T10:00:00Z", leg(USDC, "100", "100"), leg(BONK, "10", "100")),
      id: "z-buy",
    };
    const aBuy = {
      ...swap(MAIN, "2026-02-01T10:00:00Z", leg(USDC, "200", "200"), leg(BONK, "10", "200")),
      id: "a-buy",
    };
    const sell = swap(MAIN, "2026-04-01T10:00:00Z", leg(BONK, "10", "300"), leg(USDC, "300", "300"));
    const open = [opening(MAIN, USDC, "300", "300")];

    for (const events of [
      [zBuy, aBuy, sell],
      [aBuy, zBuy, sell],
    ]) {
      const r = readLedger({ wallets: [signed(MAIN)], events, opening: open });
      const sale = r.disposals.find((d) => d.mint === BONK);
      expect(sale?.costUsd.toString()).toBe("200");
      expect(sale?.gainUsd?.toString()).toBe("100");
    }
  });

  it("pairs moves the same way whatever order the transfers are listed in", () => {
    // One move from Main to Bot at T, a second move at T+550s, and one receipt in Bot at T+300s.
    // In time order the first move takes the receipt (300s away); the second is 250s from it,
    // so pairing it first would give the receipt to the wrong move.
    const T = t("2026-06-01T00:00:00Z");
    const out1 = {
      kind: "transfer" as const,
      id: "out-1",
      sig: "sig-out-1",
      wallet: MAIN,
      time: T,
      direction: "out" as const,
      counterparty: BOT,
      leg: leg(BONK, "7", "7"),
    };
    const out2 = { ...out1, id: "out-2", sig: "sig-out-2", time: T + 550 };
    const in1 = {
      kind: "transfer" as const,
      id: "in-1",
      sig: "sig-in-1",
      wallet: BOT,
      time: T + 300,
      direction: "in" as const,
      counterparty: MAIN,
      leg: leg(BONK, "7", "7"),
    };
    const wallets = [signed(MAIN), signed(BOT)];

    const inOrder = readLedger({ wallets, events: [out1, in1, out2] });
    const reversed = readLedger({ wallets, events: [out2, in1, out1] });

    for (const r of [inOrder, reversed]) {
      expect(r.moves).toHaveLength(2);
      expect(r.moves.find((m) => m.time === T)?.paired).toBe(true);
      expect(r.moves.find((m) => m.time === T + 550)?.paired).toBe(false);
    }
  });
});

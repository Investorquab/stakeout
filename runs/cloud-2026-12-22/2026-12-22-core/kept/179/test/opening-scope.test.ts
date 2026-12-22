import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import type { GroupWallet } from "../src/types";
import { BONK, BOT, leg, MAIN, opening, swap, USDC } from "./build";

describe("opening lots from outside the group", () => {
  const wallets: GroupWallet[] = [
    { address: MAIN, label: "Main", proof: "signed" },
    { address: BOT, label: "Bot", proof: "unproven" },
  ];

  it("does not let an outside wallet's opening lot pay for a group sale", () => {
    // The unproven BOT holds an opening lot of 10 BONK at $100. MAIN sells 10 BONK with no
    // purchase of its own on record, so the cost must stay unknown.
    const r = readLedger({
      wallets,
      events: [swap(MAIN, "2026-02-01T10:00:00Z", leg(BONK, "10", "100"), leg(USDC, "100", "100"))],
      opening: [opening(BOT, BONK, "10", "100")],
    });
    const sale = r.disposals.find((d) => d.mint === BONK);
    expect(sale?.costStatus).toBe("unknown");
    expect(sale?.costUsd.toString()).toBe("0");
    expect(sale?.unknownQty.toString()).toBe("10");
    expect(sale?.noRecordQty.toString()).toBe("10");
    expect(sale?.slices.map((s) => s.wallet)).toEqual([null]);
    expect(sale?.slices.every((s) => s.wallet !== BOT && s.origin === "none")).toBe(true);
    expect(r.lotsLeft.some((l) => l.wallet === BOT || l.mint === BONK)).toBe(false);
  });
});

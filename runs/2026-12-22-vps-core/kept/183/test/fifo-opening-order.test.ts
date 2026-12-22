import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import type { GroupWallet } from "../src/types";
import { BONK, leg, MAIN, opening, swap, t, USDC } from "./build";

const me: GroupWallet[] = [{ address: MAIN, label: MAIN, proof: "signed" }];

describe("FIFO order of opening lots", () => {
  // Two opening lots of the same token in one wallet, listed later-first in the input.
  const later = { ...opening(MAIN, BONK, "10", "200"), acquiredAt: t("2026-03-01T00:00:00Z") };
  const earlier = { ...opening(MAIN, BONK, "10", "100"), acquiredAt: t("2026-01-01T00:00:00Z") };

  it("sells the earlier-acquired opening lot first, whatever the input order", () => {
    const r = readLedger({
      wallets: me,
      events: [swap(MAIN, "2026-04-01T10:00:00Z", leg(BONK, "5", "75"), leg(USDC, "75", "75"))],
      opening: [later, earlier],
    });
    const sale = r.disposals.find((d) => d.mint === BONK);
    expect(sale?.slices).toHaveLength(1);
    expect(sale?.slices[0]?.lotId).toBe("opening:0");
    expect(sale?.slices[0]?.acquiredAt).toBe(t("2026-01-01T00:00:00Z"));
    expect(sale?.costUsd.toString()).toBe("50");
    expect(sale?.gainUsd?.toString()).toBe("25");
  });

  it("leaves the lots in acquisition order, with the earlier lot's remainder first", () => {
    const r = readLedger({
      wallets: me,
      events: [swap(MAIN, "2026-04-01T10:00:00Z", leg(BONK, "5", "75"), leg(USDC, "75", "75"))],
      opening: [later, earlier],
    });
    const bonkLeft = r.lotsLeft.filter((l) => l.mint === BONK);
    expect(bonkLeft.map((l) => l.id)).toEqual(["opening:0", "opening:1"]);
    expect(bonkLeft.map((l) => l.qty.toString())).toEqual(["5", "10"]);
    expect(bonkLeft.map((l) => l.costUsd?.toString())).toEqual(["50", "200"]);
    expect(bonkLeft.map((l) => l.acquiredAt)).toEqual([t("2026-01-01T00:00:00Z"), t("2026-03-01T00:00:00Z")]);
  });
});

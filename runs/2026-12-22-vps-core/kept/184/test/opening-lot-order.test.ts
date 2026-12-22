import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import type { GroupWallet } from "../src/types";
import { BONK, BOT, leg, MAIN, opening, swap, t, USDC } from "./build";

const signed = (address: string): GroupWallet => ({ address, label: address, proof: "signed" });

describe("opening lots across a wallet group", () => {
  it("consumes the oldest opening lot first even when it is listed last", () => {
    // Opening lots are listed newest-first across two wallets of the same person:
    // BOT holds 10 BONK acquired 2023 at $50 total; MAIN holds 10 BONK acquired 2021 at $20 total.
    const botNew = { ...opening(BOT, BONK, "10", "50"), acquiredAt: t("2023-06-01T00:00:00Z") };
    const mainOld = { ...opening(MAIN, BONK, "10", "20"), acquiredAt: t("2021-06-01T00:00:00Z") };
    // Sell 4 BONK in MAIN for $100, smaller than the oldest lot (10).
    const r = readLedger({
      wallets: [signed(MAIN), signed(BOT)],
      events: [swap(MAIN, "2026-01-10T00:00:00Z", leg(BONK, "4", "100"), leg(USDC, "100", "100"))],
      opening: [botNew, mainOld],
    });

    const sale = r.disposals.find((d) => d.mint === BONK);
    expect(sale?.slices).toHaveLength(1);
    const slice = sale?.slices[0];
    expect(slice?.qty.toString()).toBe("4");
    // 4 of the 10 from the 2021 lot at $20 total: $8.
    expect(slice?.costUsd?.toString()).toBe("8");
    expect(slice?.acquiredAt).toBe(t("2021-06-01T00:00:00Z"));
    expect(slice?.wallet).toBe(MAIN);
    expect(sale?.costUsd.toString()).toBe("8");
    expect(sale?.gainUsd?.toString()).toBe("92");

    // Remaining BONK: 6 of the 2021 lot at $12, then the untouched 2023 lot at $50.
    const left = r.lotsLeft.filter((l) => l.mint === BONK);
    expect(left.map((l) => l.acquiredAt)).toEqual([t("2021-06-01T00:00:00Z"), t("2023-06-01T00:00:00Z")]);
    expect(left.map((l) => l.qty.toString())).toEqual(["6", "10"]);
    expect(left.map((l) => l.costUsd?.toString())).toEqual(["12", "50"]);
    expect(left.map((l) => l.wallet)).toEqual([MAIN, BOT]);
  });
});

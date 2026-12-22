import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import type { GroupWallet } from "../src/types";
import { BONK, BOT, leg, MAIN, STRANGER, t } from "./build";

const signed = (address: string): GroupWallet => ({ address, label: address, proof: "signed" });

describe("coins received from outside the group", () => {
  it("leaves an unsold received coin in lotsLeft with origin 'received' and unknown cost", () => {
    const events = [
      {
        kind: "transfer" as const,
        id: "x:in",
        sig: "x",
        wallet: MAIN,
        time: t("2026-01-05T00:00:00Z"),
        direction: "in" as const,
        counterparty: STRANGER,
        leg: leg(BONK, "5", "5"),
      },
    ];
    const r = readLedger({ wallets: [signed(MAIN), signed(BOT)], events });
    const lot = r.lotsLeft.find((l) => l.mint === BONK);
    expect(lot).toBeDefined();
    expect(lot?.origin).toBe("received");
    expect(lot?.costUsd).toBeNull();
    expect(lot?.wallet).toBe(MAIN);
    expect(lot?.qty.toString()).toBe("5");
  });
});

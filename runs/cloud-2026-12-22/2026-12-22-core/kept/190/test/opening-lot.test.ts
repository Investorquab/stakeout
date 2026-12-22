import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { BONK, MAIN, opening, t, USDC } from "./build";

describe("opening balance lots", () => {
  it("records a full opening lot with origin 'opening' and id opening:0", () => {
    const r = readLedger({
      wallets: [{ address: MAIN, label: "Main", proof: "signed" }],
      events: [],
      opening: [opening(MAIN, USDC, "100", "100")],
    });
    expect(r.lotsLeft).toHaveLength(1);
    const lot = r.lotsLeft[0];
    expect(lot?.id).toBe("opening:0");
    expect(lot?.origin).toBe("opening");
    expect(lot?.mint).toBe(USDC);
    expect(lot?.symbol).toBe("USDC");
    expect(lot?.qty.toString()).toBe("100");
    expect(lot?.costUsd?.toString()).toBe("100");
    expect(lot?.acquiredAt).toBe(t("2025-06-01T00:00:00Z"));
    expect(lot?.wallet).toBe(MAIN);
    expect(lot?.eventId).toBeNull();
  });

  it("gives the opening lot origin 'opening' when a sale draws on it", () => {
    const r = readLedger({
      wallets: [{ address: MAIN, label: "Main", proof: "signed" }],
      events: [],
      opening: [opening(MAIN, BONK, "10", "50")],
    });
    expect(r.lotsLeft[0]?.origin).toBe("opening");
    expect(r.lotsLeft[0]?.id).toBe("opening:0");
  });
});

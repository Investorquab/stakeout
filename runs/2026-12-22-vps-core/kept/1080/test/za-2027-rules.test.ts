import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { computeZa2027 } from "../src/packs/za-2027";
import type { GroupWallet } from "../src/types";
import { BONK, BOT, DEAD, leg, MAIN, move, opening, swap, USDC } from "./build";

const signed = (address: string, label = address): GroupWallet => ({ address, label, proof: "signed" });
const BASE_RULES = ["za-swap", "za-fifo", "za-rate"];

describe("South Africa 2027: rules attached to each disposal row", () => {
  it("gives a plain priced sale the base rules only", () => {
    // Sells $100 of USDC held in the same wallet it was bought in: no cross-wallet cost, no nil price.
    const r = readLedger({
      wallets: [signed(MAIN)],
      opening: [opening(MAIN, USDC, "100", "100")],
      events: [swap(MAIN, "2026-06-01T10:00:00Z", leg(USDC, "100", "100"), leg(BONK, "1000", "100"))],
    });
    const report = computeZa2027(r);
    const row = report.rows.find((x) => x.disposal.mint === USDC);
    expect(row?.disposal.costFromOtherWallet).toBe(false);
    expect(row?.disposal.price.kind).toBe("trade");
    expect(row?.rules).toEqual(BASE_RULES);
  });

  it("appends own-move when the cost was paid from another wallet in the group", () => {
    // Bought in the main wallet, moved to the bot wallet, sold there.
    const events = [
      swap(MAIN, "2026-05-01T09:00:00Z", leg(USDC, "100", "100"), leg(BONK, "1000", "100")),
      ...move(MAIN, BOT, "2026-05-01T09:05:00Z", leg(BONK, "1000", "100")),
      swap(BOT, "2026-05-02T12:00:00Z", leg(BONK, "1000", "150"), leg(USDC, "150", "150")),
    ];
    const r = readLedger({
      wallets: [signed(MAIN), signed(BOT)],
      opening: [opening(MAIN, USDC, "100", "100")],
      events,
    });
    const row = computeZa2027(r).rows.find((x) => x.disposal.mint === BONK);
    expect(row?.disposal.costFromOtherWallet).toBe(true);
    expect(row?.rules).toEqual([...BASE_RULES, "own-move"]);
  });

  it("appends nil when the sold leg is nil-priced", () => {
    const nil = { kind: "nil" as const, evidence: "pool had no trades for 30 days" };
    const r = readLedger({
      wallets: [signed(MAIN)],
      events: [swap(MAIN, "2026-06-01T10:00:00Z", leg(DEAD, "5", "0", nil), leg(BONK, "1", "0", nil))],
    });
    const row = computeZa2027(r).rows.find((x) => x.disposal.mint === DEAD);
    expect(row?.disposal.price.kind).toBe("nil");
    expect(row?.disposal.costFromOtherWallet).toBe(false);
    expect(row?.rules).toEqual([...BASE_RULES, "nil"]);
  });
});

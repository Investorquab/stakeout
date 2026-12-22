import { describe, expect, it } from "vitest";
import { pairMoves, readLedger } from "../src/ledger";
import type { GroupWallet } from "../src/types";
import { BONK, BOT, leg, MAIN, move, STRANGER, USDC } from "./build";

const signed = (address: string, label = address): GroupWallet => ({ address, label, proof: "signed" });

// Each case keeps the outbound O from MAIN to BOT and changes one property of an otherwise
// matching unused inbound I. I must never pair with O.
describe("pairing candidates must match every property of the outbound", () => {
  const base = () => {
    const [out, inn] = move(MAIN, BOT, "2026-01-01T00:00:00Z", leg(BONK, "7", "7"));
    if (!out || !inn) throw new Error("builder");
    return { out, inn };
  };

  it("does not pair an unused inbound whose wallet differs from the outbound's counterparty", () => {
    const { out, inn } = base();
    const stray = { ...inn, id: "stray:in", wallet: STRANGER };
    const m = pairMoves([out, stray]);
    expect(m).toHaveLength(2);
    expect(m.every((x) => !x.paired)).toBe(true);
  });

  it("does not pair an unused inbound whose counterparty differs from the outbound's wallet", () => {
    const { out, inn } = base();
    const other = { ...inn, id: "cp:in", counterparty: STRANGER };
    const m = pairMoves([out, other]);
    expect(m).toHaveLength(2);
    expect(m.every((x) => !x.paired)).toBe(true);
  });

  it("does not pair an unused inbound with a different mint, even with the same signature", () => {
    const { out, inn } = base();
    const otherMint = { ...inn, id: "mint:in", leg: leg(USDC, "7", "7") };
    const m = pairMoves([out, otherMint]);
    expect(m).toHaveLength(2);
    expect(m.every((x) => !x.paired)).toBe(true);
    expect(m.some((x) => x.mint === USDC && !x.paired)).toBe(true);
  });

  it("does not pair an unused inbound whose amount differs", () => {
    const { out, inn } = base();
    const otherAmount = { ...inn, id: "amt:in", leg: leg(BONK, "8", "8") };
    const m = pairMoves([out, otherAmount]);
    expect(m).toHaveLength(2);
    expect(m.every((x) => !x.paired)).toBe(true);
  });

  it("does not consume a different-mint inbound as the cost source in readLedger", () => {
    const [out, inn] = move(MAIN, BOT, "2026-01-01T00:00:00Z", leg(BONK, "7", "7"));
    if (!out || !inn) throw new Error("builder");
    const r = readLedger({
      wallets: [signed(MAIN), signed(BOT)],
      events: [out, { ...inn, leg: leg(USDC, "7", "7") }],
    });
    expect(r.moves).toHaveLength(2);
    expect(r.moves.every((x) => !x.paired)).toBe(true);
    expect(r.moves.map((x) => x.mint).sort()).toEqual([BONK, USDC].sort());
    expect(r.lotsLeft).toHaveLength(0);
  });

  it("still pairs the matching inbound (control)", () => {
    const { out, inn } = base();
    const m = pairMoves([out, inn]);
    expect(m).toHaveLength(1);
    expect(m[0]?.paired).toBe(true);
  });

  it("does not re-pair an inbound already used by an earlier outbound", () => {
    const { out, inn } = base();
    const second = { ...out, id: "second:out", sig: "second", time: out.time + 60 };
    const m = pairMoves([out, inn, second]);
    expect(m).toHaveLength(2);
    expect(m[0]?.paired).toBe(true);
    expect(m[1]?.paired).toBe(false);
  });
});

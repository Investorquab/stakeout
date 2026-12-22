import { describe, expect, it } from "vitest";
import { pairMoves } from "../src/ledger";
import type { TransferEvent } from "../src/types";
import { BONK, BOT, leg, MAIN, STRANGER, t, USDC } from "./build";

// Hand-built transfer events with independent signatures, so the signature match never applies.
const transfer = (
  direction: "in" | "out",
  wallet: string,
  counterparty: string,
  sig: string,
  at: string,
  mint: string,
  amount: string,
): TransferEvent => ({
  kind: "transfer",
  id: `${sig}:${direction}`,
  sig,
  wallet,
  time: t(at),
  direction,
  counterparty,
  leg: leg(mint, amount, amount),
});

const T0 = "2026-03-01T12:00:00Z";

describe("pairMoves candidate selection without a signature match", () => {
  it("pairs the outbound leg with the matching amount, not the closer inbound leg with a different amount", () => {
    const out = transfer("out", MAIN, BOT, "out-sig", T0, BONK, "7");
    // Same mint and amount, five minutes away.
    const matchFar = transfer("in", BOT, MAIN, "in-far", "2026-03-01T12:05:00Z", BONK, "7");
    // Closer in time (one minute), but a different amount.
    const closeOther = transfer("in", BOT, MAIN, "in-close", "2026-03-01T12:01:00Z", BONK, "9");

    const moves = pairMoves([out, closeOther, matchFar]);

    const outMove = moves.find((m) => m.sig === "out-sig");
    expect(outMove?.paired).toBe(true);
    const unpaired = moves.filter((m) => !m.paired);
    expect(unpaired).toHaveLength(1);
    expect(unpaired[0]?.sig).toBe("in-close");
    expect(unpaired[0]?.qty.toString()).toBe("9");
  });

  it("does not pair across a different mint even when it is closest in time", () => {
    const out = transfer("out", MAIN, BOT, "out-sig", T0, BONK, "7");
    const closeOtherMint = transfer("in", BOT, MAIN, "in-close", "2026-03-01T12:01:00Z", USDC, "7");
    const matchFar = transfer("in", BOT, MAIN, "in-far", "2026-03-01T12:05:00Z", BONK, "7");

    const moves = pairMoves([out, closeOtherMint, matchFar]);

    expect(moves.find((m) => m.sig === "out-sig")?.paired).toBe(true);
    const unpaired = moves.filter((m) => !m.paired);
    expect(unpaired).toHaveLength(1);
    expect(unpaired[0]?.sig).toBe("in-close");
    expect(unpaired[0]?.mint).toBe(USDC);
  });

  it("does not pair with an inbound leg from a different counterparty even when it is closest in time", () => {
    const out = transfer("out", MAIN, BOT, "out-sig", T0, BONK, "7");
    const closeStranger = transfer("in", BOT, STRANGER, "in-close", "2026-03-01T12:01:00Z", BONK, "7");
    const matchFar = transfer("in", BOT, MAIN, "in-far", "2026-03-01T12:05:00Z", BONK, "7");

    const moves = pairMoves([out, closeStranger, matchFar]);

    expect(moves.find((m) => m.sig === "out-sig")?.paired).toBe(true);
    const unpaired = moves.filter((m) => !m.paired);
    expect(unpaired).toHaveLength(1);
    expect(unpaired[0]?.sig).toBe("in-close");
    expect(unpaired[0]?.from).toBe(STRANGER);
  });

  it("does not reuse an inbound leg already paired, even when it is the closest in time", () => {
    const out1 = transfer("out", MAIN, BOT, "out-1", T0, BONK, "7");
    const out2 = transfer("out", MAIN, BOT, "out-2", "2026-03-01T12:00:20Z", BONK, "7");
    // Closest to out1; out1 takes it first.
    const inA = transfer("in", BOT, MAIN, "in-a", "2026-03-01T12:00:10Z", BONK, "7");
    // Farther away, still inside the window; the only leg left for out2.
    const inB = transfer("in", BOT, MAIN, "in-b", "2026-03-01T12:08:00Z", BONK, "7");

    const moves = pairMoves([out1, out2, inA, inB]);

    const outs = moves.filter((m) => m.sig.startsWith("out-"));
    expect(outs).toHaveLength(2);
    expect(outs.every((m) => m.paired)).toBe(true);
    // Both inbound legs were consumed exactly once: no unpaired inbound move remains.
    expect(moves.filter((m) => !m.paired)).toHaveLength(0);
    expect(moves).toHaveLength(2);
  });
});

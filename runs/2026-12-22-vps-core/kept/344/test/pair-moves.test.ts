import { describe, expect, it } from "vitest";
import { pairMoves } from "../src/ledger";
import type { TransferEvent } from "../src/types";
import { BONK, BOT, leg, MAIN, OLD, t } from "./build";

const T0 = t("2026-05-01T09:00:00Z");

const transfer = (
  id: string,
  sig: string,
  wallet: string,
  counterparty: string,
  direction: TransferEvent["direction"],
  time: number,
): TransferEvent => ({
  kind: "transfer",
  id,
  sig,
  wallet,
  time,
  direction,
  counterparty,
  leg: leg(BONK, "100", "100"),
});

describe("pairing moves: choosing the inflow for an outflow", () => {
  it("pairs with the wallet-matched inflow, not a same-signature decoy of the same mint and amount", () => {
    const out = transfer("m:out", "sigA", MAIN, BOT, "out", T0);
    // Same signature and amount, but it came from a third wallet, not from BOT.
    const decoy = transfer("decoy:in", "sigA", OLD, MAIN, "in", T0);
    // Correct inflow: from BOT back to MAIN, a little later, different signature.
    const real = transfer("real:in", "sigB", BOT, MAIN, "in", T0 + 120);

    const moves = pairMoves([out, decoy, real]);
    expect(moves).toHaveLength(2);
    expect(moves.filter((m) => m.paired)).toHaveLength(1);

    // The decoy is the one left unpaired: it is a move into OLD, not the one BOT sent.
    const unpaired = moves.find((m) => !m.paired);
    expect(unpaired?.from).toBe(MAIN);
    expect(unpaired?.to).toBe(OLD);
  });

  it("never reuses an inflow that an earlier outflow already paired, even with matching mint and amount", () => {
    const out1 = transfer("a:out", "sigA", MAIN, BOT, "out", T0);
    const in1 = transfer("a:in", "sigA", BOT, MAIN, "in", T0);
    // A second outflow of the same mint and amount, a minute later, with no inflow of its own.
    const out2 = transfer("b:out", "sigB", MAIN, BOT, "out", T0 + 60);

    const moves = pairMoves([out1, in1, out2]);
    const first = moves.find((m) => m.sig === "sigA");
    const second = moves.find((m) => m.sig === "sigB");
    expect(first?.paired).toBe(true);
    expect(second?.paired).toBe(false);
    expect(moves.filter((m) => m.paired)).toHaveLength(1);
  });
});

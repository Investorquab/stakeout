import { describe, expect, it } from "vitest";
import { pairMoves } from "../src/ledger";
import type { TransferEvent } from "../src/types";
import { BONK, BOT, leg, MAIN, STRANGER, t } from "./build";

const at = t("2026-01-01T00:00:00Z");

// The one outgoing transfer: MAIN sends 7 BONK to BOT.
const out: TransferEvent = {
  kind: "transfer",
  id: "S:out",
  sig: "S",
  wallet: MAIN,
  time: at,
  direction: "out",
  counterparty: BOT,
  leg: leg(BONK, "7", "7"),
};

describe("pairing a move checks the other side's counterparty", () => {
  it("pairs by signature with the incoming event whose counterparty is the sender", () => {
    // Same signature, but this incoming event says it came from STRANGER, not MAIN.
    const wrongSameSig: TransferEvent = {
      kind: "transfer",
      id: "S:in-wrong",
      sig: "S",
      wallet: BOT,
      time: at,
      direction: "in",
      counterparty: STRANGER,
      leg: leg(BONK, "7", "7"),
    };
    // Real counterpart: from MAIN, different signature, a little later.
    const rightOtherSig: TransferEvent = {
      ...wrongSameSig,
      id: "Y:in",
      sig: "Y",
      time: at + 120,
      counterparty: MAIN,
    };

    const moves = pairMoves([out, wrongSameSig, rightOtherSig]);

    expect(moves.find((m) => m.sig === "S" && m.from === MAIN)?.paired).toBe(true);
    // The unused incoming event must be the STRANGER one.
    const unpaired = moves.filter((m) => !m.paired);
    expect(unpaired).toHaveLength(1);
    expect(unpaired[0]?.from).toBe(STRANGER);
  });

  it("pairs by time window with the incoming event whose counterparty is the sender", () => {
    // No signature match. The closest-in-time event came from STRANGER, so it must be skipped.
    const wrongClosest: TransferEvent = {
      kind: "transfer",
      id: "X:in",
      sig: "X",
      wallet: BOT,
      time: at + 10,
      direction: "in",
      counterparty: STRANGER,
      leg: leg(BONK, "7", "7"),
    };
    const rightLater: TransferEvent = {
      ...wrongClosest,
      id: "Y:in",
      sig: "Y",
      time: at + 300,
      counterparty: MAIN,
    };

    const moves = pairMoves([out, wrongClosest, rightLater]);

    expect(moves.find((m) => m.sig === "S" && m.from === MAIN)?.paired).toBe(true);
    const unpaired = moves.filter((m) => !m.paired);
    expect(unpaired).toHaveLength(1);
    expect(unpaired[0]?.from).toBe(STRANGER);
  });
});

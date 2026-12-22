import { describe, expect, it } from "vitest";
import { pairMoves } from "../src/ledger";
import type { TransferEvent } from "../src/types";
import { BONK, BOT, leg, MAIN, t } from "./build";

describe("pairMoves ordering", () => {
  it("returns moves sorted ascending by time when an unpaired in is earlier than an out", () => {
    // The out is from MAIN to BOT at 10:00. Its counterpart never appears, so it is unpaired.
    // The in is from BOT to MAIN at 09:00, also unpaired: BOT's record has no matching out.
    // Insertion order puts the outs first, so the sort is what puts the 09:00 in first.
    const out: TransferEvent = {
      kind: "transfer",
      id: "sig-late:out",
      sig: "sig-late",
      wallet: MAIN,
      time: t("2026-05-01T10:00:00Z"),
      direction: "out",
      counterparty: BOT,
      leg: leg(BONK, "7", "7"),
    };
    const early: TransferEvent = {
      kind: "transfer",
      id: "sig-early:in",
      sig: "sig-early",
      wallet: MAIN,
      time: t("2026-05-01T09:00:00Z"),
      direction: "in",
      counterparty: BOT,
      leg: leg(BONK, "3", "3"),
    };

    const moves = pairMoves([out, early]);

    expect(moves.map((m) => m.sig)).toEqual(["sig-early", "sig-late"]);
    expect(moves.map((m) => m.time)).toEqual([t("2026-05-01T09:00:00Z"), t("2026-05-01T10:00:00Z")]);
    expect(moves.every((m) => !m.paired)).toBe(true);
    for (let i = 1; i < moves.length; i++) {
      expect(moves[i - 1]!.time).toBeLessThanOrEqual(moves[i]!.time);
    }
  });
});

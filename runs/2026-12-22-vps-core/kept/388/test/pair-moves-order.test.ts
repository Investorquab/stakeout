import { describe, expect, it } from "vitest";
import { pairMoves } from "../src/ledger";
import type { TransferEvent } from "../src/types";
import { BONK, BOT, leg, MAIN, STRANGER, t } from "./build";

describe("pairMoves result order", () => {
  it("returns unpaired moves sorted ascending by time, even when an outgoing transfer comes later", () => {
    const base = t("2026-01-01T00:00:00Z");
    // Outgoing transfer at t+200 with no matching incoming record: unpaired.
    const out: TransferEvent = {
      kind: "transfer",
      id: "out:1",
      sig: "out-sig",
      wallet: MAIN,
      time: base + 200,
      direction: "out",
      counterparty: BOT,
      leg: leg(BONK, "7", "7"),
    };
    // Incoming transfer at t+100 from outside the group: unpaired.
    const inn: TransferEvent = {
      kind: "transfer",
      id: "in:1",
      sig: "in-sig",
      wallet: MAIN,
      time: base + 100,
      direction: "in",
      counterparty: STRANGER,
      leg: leg(BONK, "5", "5"),
    };

    const moves = pairMoves([out, inn]);

    expect(moves).toHaveLength(2);
    expect(moves.every((m) => !m.paired)).toBe(true);
    expect(moves.map((m) => m.time)).toEqual([base + 100, base + 200]);
  });
});

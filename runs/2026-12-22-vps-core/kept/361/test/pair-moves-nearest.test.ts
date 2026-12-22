import { describe, expect, it } from "vitest";
import { pairMoves } from "../src/ledger";
import type { TransferEvent } from "../src/types";
import { BONK, BOT, leg, MAIN, move, t } from "./build";

describe("pairing moves picks the nearest candidate", () => {
  it("pairs an outbound transfer with the nearer inbound when the farther one comes first", () => {
    const [out] = move(MAIN, BOT, "2026-01-01T00:00:00Z", leg(BONK, "7", "7"));
    if (!out) throw new Error("builder");
    const base = t("2026-01-01T00:00:00Z");
    const leg7 = leg(BONK, "7", "7");
    const far: TransferEvent = {
      kind: "transfer",
      id: "far:in",
      sig: "far-sig",
      wallet: BOT,
      time: base + 500,
      direction: "in",
      counterparty: MAIN,
      leg: leg7,
    };
    const near: TransferEvent = {
      kind: "transfer",
      id: "near:in",
      sig: "near-sig",
      wallet: BOT,
      time: base + 60,
      direction: "in",
      counterparty: MAIN,
      leg: leg7,
    };

    // Farther candidate first in array order, no signature match.
    const moves = pairMoves([out, far, near]);

    const outMove = moves.find((m) => m.sig === out.sig);
    expect(outMove?.paired).toBe(true);
    // The nearer inbound was consumed, so the unpaired leftover is the farther one.
    const leftover = moves.filter((m) => !m.paired);
    expect(leftover).toHaveLength(1);
    expect(leftover[0]?.sig).toBe("far-sig");
  });
});

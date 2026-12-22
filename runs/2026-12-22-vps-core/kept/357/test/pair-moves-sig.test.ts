import { describe, expect, it } from "vitest";
import { pairMoves } from "../src/ledger";
import type { TransferEvent } from "../src/types";
import { BONK, BOT, leg, MAIN, t } from "./build";

describe("pairing moves prefers the matching signature", () => {
  it("pairs an outbound with the inbound sharing its signature, even outside the time window", () => {
    const t0 = t("2026-01-01T00:00:00Z");
    const out: TransferEvent = {
      kind: "transfer",
      id: "main:out",
      sig: "s1",
      wallet: MAIN,
      time: t0,
      direction: "out",
      counterparty: BOT,
      leg: leg(BONK, "7", "7"),
    };
    // Same mint and amount, but outside the 600s window.
    const match: TransferEvent = {
      kind: "transfer",
      id: "bot:in-match",
      sig: "s1",
      wallet: BOT,
      time: t0 + 3600,
      direction: "in",
      counterparty: MAIN,
      leg: leg(BONK, "7", "7"),
    };
    // Same mint and amount, inside the window, different signature.
    const decoy: TransferEvent = {
      kind: "transfer",
      id: "bot:in-decoy",
      sig: "other",
      wallet: BOT,
      time: t0 + 60,
      direction: "in",
      counterparty: MAIN,
      leg: leg(BONK, "7", "7"),
    };

    const moves = pairMoves([out, match, decoy]);

    const outMove = moves.find((m) => m.sig === "s1" && m.from === MAIN);
    expect(outMove?.paired).toBe(true);
    // Only the unused inbound remains unpaired, and it must be the decoy.
    const leftover = moves.filter((m) => !m.paired);
    expect(leftover).toHaveLength(1);
    expect(leftover[0]?.sig).toBe("other");
    expect(leftover[0]?.time).toBe(t0 + 60);
  });
});

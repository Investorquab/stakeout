import { describe, expect, it } from "vitest";
import { pairMoves } from "../src/ledger";
import type { TransferEvent } from "../src/types";
import { BONK, BOT, leg, MAIN, t } from "./build";

const base = t("2026-01-01T00:00:00Z");

const out: TransferEvent = {
  kind: "transfer",
  id: "out:1",
  sig: "A",
  wallet: MAIN,
  time: base,
  direction: "out",
  counterparty: BOT,
  leg: leg(BONK, "7", "7"),
} as TransferEvent;

const inWith = (id: string, sig: string, time: number): TransferEvent =>
  ({
    kind: "transfer",
    id,
    sig,
    wallet: BOT,
    time,
    direction: "in",
    counterparty: MAIN,
    leg: leg(BONK, "7", "7"),
  }) as TransferEvent;

describe("pairMoves signature preference", () => {
  it("pairs the signature-matching transfer even when another same-amount transfer is nearer in time", () => {
    // Both candidates are inside the 600s window. The matching signature is 300s away,
    // the other candidate is 10s away. The signature match must win.
    const matching = inWith("in:a", "A", base + 300);
    const nearer = inWith("in:b", "B", base + 10);
    const moves = pairMoves([out, matching, nearer]);

    const paired = moves.filter((m) => m.paired);
    expect(paired).toHaveLength(1);
    expect(paired[0]?.sig).toBe("A");

    const unpaired = moves.filter((m) => !m.paired);
    expect(unpaired).toHaveLength(1);
    expect(unpaired[0]?.sig).toBe("B");
  });

  it("pairs the signature-matching transfer even when it is outside the time window", () => {
    // The matching signature is an hour away, outside the window; the other candidate is
    // inside it. The signature match is still the one picked.
    const matching = inWith("in:a", "A", base + 3600);
    const nearer = inWith("in:b", "B", base + 10);
    const moves = pairMoves([out, matching, nearer]);

    const unpaired = moves.filter((m) => !m.paired);
    expect(unpaired).toHaveLength(1);
    expect(unpaired[0]?.sig).toBe("B");
    expect(moves.find((m) => m.paired)?.sig).toBe("A");
  });
});

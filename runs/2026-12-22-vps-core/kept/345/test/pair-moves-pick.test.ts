import { describe, expect, it } from "vitest";
import { pairMoves } from "../src/ledger";
import type { TransferEvent } from "../src/types";
import { BONK, BOT, leg, MAIN, STRANGER, t } from "./build";

const transfer = (
  id: string,
  sig: string,
  wallet: string,
  direction: "in" | "out",
  counterparty: string,
  at: string,
): TransferEvent => ({
  kind: "transfer",
  id,
  sig,
  wallet,
  time: t(at),
  direction,
  counterparty,
  leg: leg(BONK, "5", "5"),
});

describe("pairing moves: choosing the inbound side", () => {
  it("pairs an outflow with the inbound from its own counterparty, not a closer unrelated inbound", () => {
    const out = transfer("out:1", "sig-out", MAIN, "out", BOT, "2026-03-01T10:00:00Z");
    // Same mint and amount, closer in time, but from an unrelated wallet.
    const unrelated = transfer("in:stranger", "sig-stranger", BOT, "in", STRANGER, "2026-03-01T10:01:00Z");
    // The real counterpart: from MAIN into BOT, five minutes later.
    const real = transfer("in:real", "sig-real", BOT, "in", MAIN, "2026-03-01T10:05:00Z");

    const moves = pairMoves([out, unrelated, real]);

    const paired = moves.filter((m) => m.paired);
    const unpaired = moves.filter((m) => !m.paired);
    expect(paired).toHaveLength(1);
    expect(paired[0]?.from).toBe(MAIN);
    expect(paired[0]?.to).toBe(BOT);
    expect(paired[0]?.time).toBe(t("2026-03-01T10:00:00Z"));
    // The unrelated inbound is left alone as an unpaired move from its own counterparty.
    expect(unpaired).toHaveLength(1);
    expect(unpaired[0]?.from).toBe(STRANGER);
  });

  it("skips an inbound already claimed by an earlier outflow and takes the next candidate", () => {
    // in1 is the nearest inbound to both outflows; once out1 claims it, out2 must take in2.
    const out1 = transfer("out:1", "sig-out-1", MAIN, "out", BOT, "2026-03-02T10:00:00Z");
    const out2 = transfer("out:2", "sig-out-2", MAIN, "out", BOT, "2026-03-02T10:02:00Z");
    const in1 = transfer("in:1", "sig-in-1", BOT, "in", MAIN, "2026-03-02T10:01:00Z");
    const in2 = transfer("in:2", "sig-in-2", BOT, "in", MAIN, "2026-03-02T10:08:00Z");

    const moves = pairMoves([out1, out2, in1, in2]);

    // Both outflows pair, each with its own inbound; no inbound is left over.
    expect(moves).toHaveLength(2);
    expect(moves.every((m) => m.paired)).toBe(true);
    expect(moves.map((m) => m.time)).toEqual([t("2026-03-02T10:00:00Z"), t("2026-03-02T10:02:00Z")]);
  });
});

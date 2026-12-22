import { describe, expect, it } from "vitest";
import { pairMoves } from "../src/ledger";
import type { TransferEvent } from "../src/types";
import { BONK, BOT, leg, MAIN, STRANGER, t } from "./build";

describe("pairing moves never uses an unrelated wallet's incoming transfer", () => {
  const start = t("2026-01-01T00:00:00Z");
  const out: TransferEvent = {
    kind: "transfer",
    id: "main:out",
    sig: "sig-out",
    wallet: MAIN,
    time: start,
    direction: "out",
    counterparty: BOT,
    leg: leg(BONK, "7", "7"),
  };
  // Same mint and amount, received by an unrelated wallet, closer in time, different signature.
  const strangerIn: TransferEvent = {
    kind: "transfer",
    id: "stranger:in",
    sig: "sig-stranger",
    wallet: STRANGER,
    time: start + 5,
    direction: "in",
    counterparty: MAIN,
    leg: leg(BONK, "7", "7"),
  };

  it("leaves the outgoing transfer unpaired and keeps the unrelated incoming as its own move", () => {
    const moves = pairMoves([out, strangerIn]);
    expect(moves).toHaveLength(2);
    const sent = moves.find((m) => m.from === MAIN);
    expect(sent?.to).toBe(BOT);
    expect(sent?.paired).toBe(false);
    const received = moves.find((m) => m.to === STRANGER);
    expect(received).toBeDefined();
    expect(received?.from).toBe(MAIN);
    expect(received?.paired).toBe(false);
  });

  it("pairs with the legitimate candidate and does not consume the unrelated one", () => {
    // The legitimate receiver is 60 seconds later, so the unrelated transfer is the closer match.
    const legitIn: TransferEvent = {
      kind: "transfer",
      id: "bot:in",
      sig: "sig-legit",
      wallet: BOT,
      time: start + 60,
      direction: "in",
      counterparty: MAIN,
      leg: leg(BONK, "7", "7"),
    };
    const moves = pairMoves([out, strangerIn, legitIn]);
    expect(moves).toHaveLength(2);
    const sent = moves.find((m) => m.from === MAIN && m.to === BOT);
    expect(sent?.paired).toBe(true);
    const received = moves.find((m) => m.to === STRANGER);
    expect(received?.from).toBe(MAIN);
    expect(received?.paired).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { pairMoves } from "../src/ledger";
import type { TransferEvent } from "../src/types";
import { BONK, BOT, leg, MAIN, OLD, STRANGER, t } from "./build";

const at = t("2026-01-01T00:00:00Z");

function out(id: string, wallet: string, counterparty: string, amount = "7", time = at): TransferEvent {
  return { kind: "transfer", id: `${id}:out`, sig: id, wallet, time, direction: "out", counterparty, leg: leg(BONK, amount, amount) };
}

function inn(id: string, wallet: string, counterparty: string, amount = "7", time = at): TransferEvent {
  return { kind: "transfer", id: `${id}:in`, sig: id, wallet, time, direction: "in", counterparty, leg: leg(BONK, amount, amount) };
}

describe("pairMoves requires the incoming side to come from the outgoing wallet's counterparty", () => {
  it("does not pair an incoming leg whose sender matches but whose receiver is an unrelated wallet", () => {
    // MAIN sends 7 BONK to BOT. The only incoming leg is received by OLD, not BOT, but names MAIN as its sender.
    const o = out("a", MAIN, BOT);
    const i = inn("b", OLD, MAIN);
    const moves = pairMoves([o, i]);

    const outMove = moves.find((m) => m.sig === "a");
    expect(outMove?.paired).toBe(false);
    expect(moves.filter((m) => m.paired)).toHaveLength(0);
    // The incoming leg stays a separate, unpaired move.
    expect(moves).toHaveLength(2);
  });

  it("does not reuse an incoming leg already paired to another outgoing leg", () => {
    // First move MAIN -> BOT pairs with BOT's incoming leg. A second outgoing leg from MAIN to
    // STRANGER, same token and amount, must not claim that already-used incoming leg.
    const o1 = out("a", MAIN, BOT);
    const i1 = inn("a", BOT, MAIN);
    const o2 = out("c", MAIN, STRANGER, "7", at + 60);
    const i2 = inn("x", OLD, MAIN, "7", at + 30);
    const moves = pairMoves([o1, i1, o2, i2]);

    expect(moves.find((m) => m.sig === "a")?.paired).toBe(true);
    expect(moves.find((m) => m.sig === "c")?.paired).toBe(false);
  });
});

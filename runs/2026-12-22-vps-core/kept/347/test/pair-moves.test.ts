import { describe, expect, it } from "vitest";
import { pairMoves } from "../src/ledger";
import type { TransferEvent } from "../src/types";
import { BONK, BOT, leg, MAIN, OLD, t } from "./build";

const T0 = t("2026-01-01T00:00:00Z");

/** A coin sent from `wallet` to `counterparty`. */
const outflow = (id: string, wallet: string, counterparty: string, sig: string, time: number): TransferEvent => ({
  kind: "transfer",
  id,
  sig,
  wallet,
  time,
  direction: "out",
  counterparty,
  leg: leg(BONK, "7", "7"),
});

/** A coin received by `wallet` from `counterparty`. */
const inflow = (id: string, wallet: string, counterparty: string, sig: string, time: number): TransferEvent => ({
  kind: "transfer",
  id,
  sig,
  wallet,
  time,
  direction: "in",
  counterparty,
  leg: leg(BONK, "7", "7"),
});

describe("pairing moves by counterparty wallet", () => {
  it("pairs each outflow with the inflow from its own counterparty wallet", () => {
    // Two identical outflows, to BOT and to OLD. Inflows differ only by the receiving wallet.
    const transfers = [
      outflow("main:out:bot", MAIN, BOT, "sig-bot", T0),
      outflow("main:out:old", MAIN, OLD, "sig-old", T0 + 100),
      inflow("bot:in", BOT, MAIN, "sig-in-bot", T0 + 300),
      inflow("old:in", OLD, MAIN, "sig-in-old", T0 + 50),
    ];
    const moves = pairMoves(transfers);
    expect(moves).toHaveLength(2);
    expect(moves.every((m) => m.paired)).toBe(true);
    expect(moves.find((m) => m.sig === "sig-bot")?.to).toBe(BOT);
    expect(moves.find((m) => m.sig === "sig-old")?.to).toBe(OLD);
  });

  it("does not pair an outflow with an inflow received by a different wallet", () => {
    // The only inflow is received by OLD, but the outflow went to BOT: they must not pair.
    const transfers = [
      outflow("main:out:bot", MAIN, BOT, "sig-bot", T0),
      inflow("old:in", OLD, MAIN, "sig-in-old", T0 + 10),
    ];
    const moves = pairMoves(transfers);
    expect(moves).toHaveLength(2);
    expect(moves.find((m) => m.sig === "sig-bot")?.paired).toBe(false);
    expect(moves.find((m) => m.sig === "sig-in-old")?.paired).toBe(false);
  });

  it("consumes an inflow once, so a second outflow competing for it stays unpaired", () => {
    // Two outflows of the same amount to BOT compete for one inflow in BOT.
    const transfers = [
      outflow("main:out:1", MAIN, BOT, "sig-1", T0),
      outflow("main:out:2", MAIN, BOT, "sig-2", T0 + 30),
      inflow("bot:in", BOT, MAIN, "sig-in", T0 + 10),
    ];
    const moves = pairMoves(transfers);
    expect(moves).toHaveLength(2);
    expect(moves.filter((m) => m.paired)).toHaveLength(1);
    expect(moves.find((m) => m.sig === "sig-1")?.paired).toBe(true);
    expect(moves.find((m) => m.sig === "sig-2")?.paired).toBe(false);
  });
});

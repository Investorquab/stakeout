import { describe, expect, it } from "vitest";
import { pairMoves } from "../src/ledger";
import { BONK, BOT, leg, MAIN, STRANGER, t } from "./build";
import type { TransferEvent } from "../src/types";

describe("pairing moves by receiving wallet", () => {
  const at = t("2026-03-01T12:00:00Z");
  const amount = leg(BONK, "250", "25");

  // Outbound from MAIN to BOT.
  const out: TransferEvent = {
    kind: "transfer",
    id: "sig-a:out",
    sig: "sig-a",
    wallet: MAIN,
    time: at,
    direction: "out",
    counterparty: BOT,
    leg: amount,
  };
  // The real receiving side: recorded at BOT, from MAIN, different signature, same time.
  const correctIn: TransferEvent = {
    kind: "transfer",
    id: "sig-b:in",
    sig: "sig-b",
    wallet: BOT,
    time: at,
    direction: "in",
    counterparty: MAIN,
    leg: amount,
  };
  // A look-alike inbound recorded at a different wallet, from MAIN, same mint and amount, and
  // carrying the outbound's signature so a signature-first match would pick it.
  const wrongWalletIn: TransferEvent = {
    kind: "transfer",
    id: "sig-a:wrong:in",
    sig: "sig-a",
    wallet: STRANGER,
    time: at,
    direction: "in",
    counterparty: MAIN,
    leg: amount,
  };

  it("pairs the outbound only with the inbound recorded at its counterparty wallet", () => {
    const moves = pairMoves([out, wrongWalletIn, correctIn]);

    const paired = moves.filter((m) => m.paired);
    expect(paired).toHaveLength(1);
    expect(paired[0]?.from).toBe(MAIN);
    expect(paired[0]?.to).toBe(BOT);

    // The wrong-wallet inbound is left unpaired, and its move runs into STRANGER.
    const unpaired = moves.filter((m) => !m.paired);
    expect(unpaired).toHaveLength(1);
    expect(unpaired[0]?.to).toBe(STRANGER);
    expect(unpaired[0]?.from).toBe(MAIN);
  });
});

import { describe, expect, it } from "vitest";
import { pairMoves } from "../src/ledger";
import type { TransferEvent } from "../src/types";
import { BONK, BOT, leg, MAIN, OLD, STRANGER, t, USDC } from "./build";

const transfer = (
  id: string,
  sig: string,
  wallet: string,
  counterparty: string,
  direction: "in" | "out",
  time: number,
  l: ReturnType<typeof leg>,
): TransferEvent => ({ kind: "transfer", id, sig, wallet, time, direction, counterparty, leg: l });

describe("pairing moves: candidate matching", () => {
  const T = t("2026-01-01T00:00:00Z");

  it("pairs an outgoing transfer only with the incoming one from its counterparty", () => {
    // The wrong-wallet incoming transfer is closer in time, so only the wallet check can reject it.
    const out = transfer("main:out", "sig-out", MAIN, BOT, "out", T, leg(BONK, "7", "7"));
    const good = transfer("bot:in", "sig-good", BOT, MAIN, "in", T + 60, leg(BONK, "7", "7"));
    const wrongWallet = transfer("old:in", "sig-wrong", OLD, STRANGER, "in", T + 10, leg(BONK, "7", "7"));

    const moves = pairMoves([out, good, wrongWallet]);
    expect(moves).toHaveLength(2);

    const paired = moves.find((m) => m.from === MAIN);
    expect(paired?.paired).toBe(true);
    expect(paired?.to).toBe(BOT);

    // The wrong incoming transfer stays unpaired, from its own counterparty.
    const leftover = moves.find((m) => m.from === STRANGER);
    expect(leftover?.paired).toBe(false);
    expect(leftover?.to).toBe(OLD);
  });

  it("pairs an outgoing transfer only with the incoming one of the same mint", () => {
    // The wrong-mint incoming transfer is closer in time and has the same amount, so only the mint check can reject it.
    const out = transfer("main:out", "sig-out", MAIN, BOT, "out", T, leg(BONK, "7", "7"));
    const good = transfer("bot:in", "sig-good", BOT, MAIN, "in", T + 60, leg(BONK, "7", "7"));
    const wrongMint = transfer("bot:usdc", "sig-usdc", BOT, MAIN, "in", T + 10, leg(USDC, "7", "7"));

    const moves = pairMoves([out, good, wrongMint]);
    expect(moves).toHaveLength(2);

    const paired = moves.find((m) => m.mint === BONK && m.from === MAIN);
    expect(paired?.paired).toBe(true);

    const leftover = moves.find((m) => m.mint === USDC);
    expect(leftover?.paired).toBe(false);
    expect(leftover?.from).toBe(MAIN);
    expect(leftover?.to).toBe(BOT);
  });

  it("consumes a matching incoming transfer only once when two outgoing transfers compete for it", () => {
    const out1 = transfer("main:out1", "sig-1", MAIN, BOT, "out", T, leg(BONK, "7", "7"));
    const out2 = transfer("main:out2", "sig-2", MAIN, BOT, "out", T + 30, leg(BONK, "7", "7"));
    const inn = transfer("bot:in", "sig-in", BOT, MAIN, "in", T + 10, leg(BONK, "7", "7"));

    const moves = pairMoves([out1, out2, inn]);
    // One incoming transfer can pair with only one outgoing transfer.
    expect(moves).toHaveLength(2);
    expect(moves.filter((m) => m.paired)).toHaveLength(1);
    expect(moves.filter((m) => !m.paired)).toHaveLength(1);
  });
});

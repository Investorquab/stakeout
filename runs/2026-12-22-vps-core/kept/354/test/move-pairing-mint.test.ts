import { describe, expect, it } from "vitest";
import { pairMoves } from "../src/ledger";
import { BONK, BOT, leg, MAIN, move, USDC } from "./build";

describe("pairing moves across different mints", () => {
  it("does not pair an incoming leg of another mint with the same amount inside the window", () => {
    const [out, inn] = move(MAIN, BOT, "2026-01-01T00:00:00Z", leg(BONK, "7", "7"));
    if (!out || !inn) throw new Error("builder");
    const otherMint = { ...inn, id: "other:in", sig: "other", time: inn.time + 60, leg: leg(USDC, "7", "7") };

    const m = pairMoves([out, otherMint]);

    expect(m).toHaveLength(2);
    expect(m.every((x) => !x.paired)).toBe(true);
    const sent = m.find((x) => x.mint === BONK);
    expect(sent).toMatchObject({ from: MAIN, to: BOT, paired: false });
    const received = m.find((x) => x.mint === USDC);
    expect(received).toMatchObject({ from: MAIN, to: BOT, qty: otherMint.leg.amount, paired: false });
  });

  it("does not pair by signature when the incoming leg has a different mint", () => {
    const [out, inn] = move(MAIN, BOT, "2026-01-01T00:00:00Z", leg(BONK, "7", "7"));
    if (!out || !inn) throw new Error("builder");
    const sameSigOtherMint = { ...inn, id: "same:in", leg: leg(USDC, "7", "7") };

    const m = pairMoves([out, sameSigOtherMint]);

    expect(m).toHaveLength(2);
    expect(m.every((x) => !x.paired)).toBe(true);
  });

  it("still pairs a matching mint and amount inside the window", () => {
    const [out, inn] = move(MAIN, BOT, "2026-01-01T00:00:00Z", leg(BONK, "7", "7"));
    if (!out || !inn) throw new Error("builder");
    const sameMint = { ...inn, id: "ok:in", sig: "ok", time: inn.time + 60 };

    const m = pairMoves([out, sameMint]);

    expect(m).toHaveLength(1);
    expect(m[0]?.paired).toBe(true);
  });
});

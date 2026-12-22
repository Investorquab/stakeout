import { describe, expect, it } from "vitest";
import { pairMoves } from "../src/ledger";
import { BONK, BOT, leg, MAIN, move } from "./build";

describe("pairing moves inside the time window", () => {
  it("pairs the outgoing leg with the closer-in-time incoming leg, not the first one listed", () => {
    const [out, inn] = move(MAIN, BOT, "2026-01-01T00:00:00Z", leg(BONK, "7", "7"));
    if (!out || !inn) throw new Error("builder");
    // Two incoming legs with the same mint and amount, both inside the 600 s window.
    // The farther one (300 s) is listed first; the nearer one (60 s) must be the match.
    const far = { ...inn, id: "far:in", sig: "far", time: inn.time + 300 };
    const near = { ...inn, id: "near:in", sig: "near", time: inn.time + 60 };

    const moves = pairMoves([out, far, near]);

    const outMove = moves.find((m) => m.sig === out.sig);
    expect(outMove?.paired).toBe(true);
    // Only the unmatched incoming leg is left over as its own move; it must be the farther one.
    const unpaired = moves.filter((m) => !m.paired);
    expect(unpaired).toHaveLength(1);
    expect(unpaired[0]?.time).toBe(far.time);
  });
});

import { describe, expect, it } from "vitest";
import { pairMoves } from "../src/ledger";
import { BONK, BOT, leg, MAIN, move } from "./build";

// Builds an out/in pair for the same token and amount with different signatures, so the
// signature match cannot pair them and only the time window decides.
function unmatchedPair(gapSeconds: number) {
  const [out, inn] = move(MAIN, BOT, "2026-01-01T00:00:00Z", leg(BONK, "7", "7"));
  if (!out || !inn) throw new Error("builder");
  const late = { ...inn, id: "other:in", sig: "other", time: out.time + gapSeconds };
  return [out, late];
}

describe("pairMoves time window boundary", () => {
  it("pairs an inbound transfer exactly windowSeconds (600) after the outbound one", () => {
    const m = pairMoves(unmatchedPair(600));
    expect(m).toHaveLength(1);
    expect(m[0]?.paired).toBe(true);
  });

  it("does not pair an inbound transfer one second beyond the window", () => {
    const m = pairMoves(unmatchedPair(601));
    expect(m).toHaveLength(2);
    expect(m.every((x) => !x.paired)).toBe(true);
  });
});

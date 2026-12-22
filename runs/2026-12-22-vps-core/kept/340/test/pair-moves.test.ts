import { describe, expect, it } from "vitest";
import { pairMoves } from "../src/ledger";
import { BONK, BOT, leg, MAIN, move, t } from "./build";

describe("pairMoves candidate filtering", () => {
  it("pairs the true counterpart, not a closer inbound with a different amount", () => {
    const [o0, i0] = move(MAIN, BOT, "2026-01-01T00:00:00Z", leg(BONK, "7", "7"));
    if (!o0 || !i0) throw new Error("builder");
    const out = { ...o0, id: "out:a", sig: "out-a" };
    const trueIn = { ...i0, id: "in:true", sig: "in-true", time: t("2026-01-01T00:02:00Z") };
    const decoy = {
      ...i0,
      id: "in:decoy",
      sig: "in-decoy",
      time: t("2026-01-01T00:00:10Z"),
      leg: leg(BONK, "9", "9"),
    };

    const moves = pairMoves([out, decoy, trueIn]);
    const paired = moves.filter((m) => m.paired);
    const unpaired = moves.filter((m) => !m.paired);

    expect(paired).toHaveLength(1);
    expect(paired[0]?.qty.toString()).toBe("7");
    expect(unpaired).toHaveLength(1);
    expect(unpaired[0]?.qty.toString()).toBe("9");
  });

  it("does not pair a second outbound to an inbound already consumed by an earlier outbound", () => {
    const [o0, i0] = move(MAIN, BOT, "2026-01-01T00:00:00Z", leg(BONK, "7", "7"));
    if (!o0 || !i0) throw new Error("builder");
    const first = { ...o0, id: "out:1", sig: "out-1" };
    const second = { ...o0, id: "out:2", sig: "out-2", time: t("2026-01-01T00:01:00Z") };
    const inbound = { ...i0, id: "in:1", sig: "in-1", time: t("2026-01-01T00:00:30Z") };

    const moves = pairMoves([first, second, inbound]);

    expect(moves.map((m) => m.paired)).toEqual([true, false]);
  });
});

import { describe, expect, it } from "vitest";
import { pairMoves } from "../src/ledger";
import type { TransferEvent } from "../src/types";
import { BONK, leg, MAIN, STRANGER } from "./build";

function unpairedOut(id: string, time: number): TransferEvent {
  return {
    kind: "transfer",
    id,
    sig: `sig-${id}`,
    wallet: MAIN,
    time,
    direction: "out",
    counterparty: STRANGER,
    leg: leg(BONK, "5", "5"),
  } as TransferEvent;
}

describe("pairMoves ordering", () => {
  it("returns unpaired moves sorted ascending by time", () => {
    const moves = pairMoves([
      unpairedOut("c:out", 300),
      unpairedOut("a:out", 100),
      unpairedOut("b:out", 200),
    ]);
    expect(moves.every((m) => !m.paired)).toBe(true);
    expect(moves.map((m) => m.time)).toEqual([100, 200, 300]);
  });
});

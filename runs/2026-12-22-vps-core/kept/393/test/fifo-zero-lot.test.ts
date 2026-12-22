import { describe, expect, it } from "vitest";
import { FifoBook, type Lot } from "../src/ledger";
import { D } from "../src/money";
import { BONK, MAIN } from "./build";

function lot(id: string, qty: string, costUsd: string, acquiredAt: number): Lot {
  return {
    id,
    mint: BONK,
    symbol: "BONK",
    qty: D(qty),
    costUsd: D(costUsd),
    acquiredAt,
    wallet: MAIN,
    origin: "opening",
    eventId: null,
  };
}

describe("FIFO ignores lots with no positive quantity", () => {
  it("neither selects a zero or negative lot as oldest nor lists it as remaining", () => {
    const book = new FifoBook();
    // Malformed lots queued before a real purchase: they must never enter the queue.
    book.add(lot("zero", "0", "0", 1));
    book.add(lot("negative", "-2", "-4", 2));
    book.add(lot("real", "10", "100", 3));

    // Sell 4 of the real lot: cost is 4/10 of $100 = $40, taken from the real lot only.
    const slices = book.take(BONK, D("4"));
    expect(slices).toHaveLength(1);
    expect(slices[0]?.lotId).toBe("real");
    expect(slices[0]?.qty.toString()).toBe("4");
    expect(slices[0]?.costUsd?.toString()).toBe("40");
    expect(slices[0]?.origin).toBe("opening");

    // Only the real lot remains: 6 BONK at $60.
    const left = book.remaining();
    expect(left.map((l) => l.id)).toEqual(["real"]);
    expect(left[0]?.qty.toString()).toBe("6");
    expect(left[0]?.costUsd?.toString()).toBe("60");
  });
});

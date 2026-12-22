import { describe, expect, it } from "vitest";
import { FifoBook, type Lot } from "../src/ledger";
import { D } from "../src/money";
import { BONK, MAIN } from "./build";

function lot(id: string, qty: string, costUsd: string): Lot {
  return {
    id,
    mint: BONK,
    symbol: "BONK",
    qty: D(qty),
    costUsd: D(costUsd),
    acquiredAt: 1,
    wallet: MAIN,
    origin: "swap",
    eventId: id,
  };
}

describe("FifoBook.take edge cases", () => {
  it("returns exactly one shortfall slice on an empty queue, without throwing", () => {
    const book = new FifoBook();
    let slices: ReturnType<FifoBook["take"]> = [];
    expect(() => {
      slices = book.take(BONK, D("3"));
    }).not.toThrow();
    expect(slices).toHaveLength(1);
    expect(slices[0]?.lotId).toBeNull();
    expect(slices[0]?.origin).toBe("none");
    expect(slices[0]?.qty.toString()).toBe("3");
    expect(slices[0]?.costUsd).toBeNull();
  });

  it("stops at a dust remainder when lots remain, leaving the next lot unchanged", () => {
    const book = new FifoBook();
    book.add(lot("a", "10", "10"));
    book.add(lot("b", "20", "40"));
    // A dust-sized quantity: nothing should be taken from any lot.
    const slices = book.take(BONK, D("1e-13"));
    expect(slices).toHaveLength(0);
    const left = book.remaining();
    expect(left.map((l) => l.id)).toEqual(["a", "b"]);
    expect(left[0]?.qty.toString()).toBe("10");
    expect(left[1]?.qty.toString()).toBe("20");
    expect(left[1]?.costUsd?.toString()).toBe("40");
  });
});

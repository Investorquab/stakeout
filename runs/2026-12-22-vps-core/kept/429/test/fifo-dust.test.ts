import { describe, expect, it } from "vitest";
import { FifoBook, type Lot } from "../src/ledger";
import { D } from "../src/money";
import { BONK, MAIN } from "./build";

const lot = (qty: string, costUsd: string): Lot => ({
  id: "lot:1",
  mint: BONK,
  symbol: "BONK",
  qty: D(qty),
  costUsd: D(costUsd),
  acquiredAt: 0,
  wallet: MAIN,
  origin: "swap",
  eventId: "lot:1",
});

describe("FIFO shortfall with dust quantities", () => {
  it("returns no slice when the only quantity taken is dust and the book is empty", () => {
    const book = new FifoBook();
    // 1e-13 is positive but below the 1e-12 dust threshold.
    expect(book.take(BONK, D("1e-13"))).toEqual([]);
  });

  it("adds no unknown-cost slice when a lot leaves only a dust remainder", () => {
    const book = new FifoBook();
    book.add(lot("5", "10"));
    // The lot covers 5; the 1e-13 left over is dust, not a shortfall.
    const slices = book.take(BONK, D("5").plus(D("1e-13")));
    expect(slices).toHaveLength(1);
    expect(slices[0]?.lotId).toBe("lot:1");
    expect(slices[0]?.costUsd?.toString()).toBe("10");
    expect(slices.some((s) => s.origin === "none")).toBe(false);
  });
});

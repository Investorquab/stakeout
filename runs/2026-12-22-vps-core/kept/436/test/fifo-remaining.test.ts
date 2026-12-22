import { describe, expect, it } from "vitest";
import { FifoBook, type Lot } from "../src/ledger";
import { D } from "../src/money";
import { BONK, MAIN, USDC } from "./build";

const lot = (id: string, mint: string, qty: string): Lot => ({
  id,
  mint,
  symbol: mint === BONK ? "BONK" : "USDC",
  qty: D(qty),
  costUsd: D("1"),
  acquiredAt: 0,
  wallet: MAIN,
  origin: "opening",
  eventId: null,
});

describe("FifoBook.remaining()", () => {
  it("leaves out a lot whose remaining quantity is dust", () => {
    const book = new FifoBook();
    book.add(lot("dust", BONK, "1e-13"));
    book.add(lot("real", BONK, "5"));

    const ids = book.remaining().map((l) => l.id);
    expect(ids).not.toContain("dust");
    expect(ids).toEqual(["real"]);
  });

  it("still returns a lot with a real remaining quantity, across tokens", () => {
    const book = new FifoBook();
    book.add(lot("bonk-dust", BONK, "1e-13"));
    book.add(lot("bonk-real", BONK, "2.5"));
    book.add(lot("usdc-dust", USDC, "0.0000000000001"));
    book.add(lot("usdc-real", USDC, "7"));

    const left = book.remaining();
    expect(left.map((l) => l.id).sort()).toEqual(["bonk-real", "usdc-real"]);
    expect(left.find((l) => l.id === "bonk-real")?.qty.toString()).toBe("2.5");
    expect(left.find((l) => l.id === "usdc-real")?.qty.toString()).toBe("7");
  });
});

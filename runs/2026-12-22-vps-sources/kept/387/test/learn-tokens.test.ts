import { describe, expect, it } from "vitest";
import type { CgTransfer } from "../src/coingecko";
import { learnTokens, NATIVE_SOL, type TokenBook } from "../src/normalize";

const TOKEN = "TokenMint1111111111111111111111111111111111";

function transfer(token_address: string, symbol: string | null, decimals: number | null, id = "t"): CgTransfer {
  return {
    id,
    type: "transfer",
    attributes: {
      block_number: 1,
      tx_hash: `sig-${id}`,
      direction: "in",
      token_address,
      amount_raw: "1000000",
      amount: null,
      block_timestamp: "2026-12-13T00:00:00Z",
      from_address: "Other",
      to_address: "Me",
      name: null,
      symbol,
      decimals,
    },
  };
}

describe("learnTokens", () => {
  it("does not record a token whose transfer row carries no symbol", () => {
    const book: TokenBook = new Map();
    learnTokens([transfer(TOKEN, null, 6, "a"), transfer(TOKEN, "", 6, "b")], book);
    expect(book.has(TOKEN)).toBe(false);
    expect(book.size).toBe(0);
  });

  it("keeps the first symbol and decimals seen for a token and ignores later rows", () => {
    const book: TokenBook = new Map();
    learnTokens([transfer(TOKEN, "AAA", 6, "1"), transfer(TOKEN, "BBB", 9, "2")], book);
    expect(book.get(TOKEN)).toEqual({ symbol: "AAA", decimals: 6 });
  });

  it("adds no entry for native SOL", () => {
    const book: TokenBook = new Map();
    learnTokens([transfer(NATIVE_SOL, "SOL", 9)], book);
    expect(book.has(NATIVE_SOL)).toBe(false);
    expect(book.size).toBe(0);
  });
});

import { describe, expect, it } from "vitest";
import type { CgTransfer } from "../src/coingecko";
import { learnTokens, NATIVE_SOL, type TokenBook } from "../src/normalize";

const ME = "D1jViQ9EoaAF84hkwjsF8cGNPzKawh65Wzqr8panBFJM";
const OTHER = "2ugbZwoLP5tQdg8vPxDM8xEAg4wLXW5RJ2dvZUGNBALU";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";

function transfer(token_address: string, symbol: string | null, decimals: number | null, i = 0): CgTransfer {
  return {
    id: `t${i}`,
    type: "transfer",
    attributes: {
      block_number: 1,
      tx_hash: `sig${i}`,
      direction: "in",
      token_address,
      amount_raw: "1000",
      amount: null,
      block_timestamp: "2026-12-13T00:00:00Z",
      from_address: OTHER,
      to_address: ME,
      name: symbol,
      symbol,
      decimals,
    },
  };
}

describe("learnTokens", () => {
  it("never records the native SOL System program id, even when the row carries a symbol", () => {
    const book: TokenBook = new Map();
    learnTokens([transfer(NATIVE_SOL, "SOL", 9)], book);
    expect(book.has(NATIVE_SOL)).toBe(false);
    expect(book.size).toBe(0);
  });

  it("records a non-native transfer that carries a symbol", () => {
    const book: TokenBook = new Map();
    learnTokens([transfer(NATIVE_SOL, "SOL", 9, 1), transfer(BONK, "Bonk", 5, 2)], book);
    expect(book.size).toBe(1);
    expect(book.get(BONK)).toEqual({ symbol: "Bonk", decimals: 5 });
    expect(book.has(NATIVE_SOL)).toBe(false);
  });
});

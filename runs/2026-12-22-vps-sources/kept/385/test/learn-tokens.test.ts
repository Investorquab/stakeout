import { describe, expect, it } from "vitest";
import type { CgTransfer } from "../src/coingecko";
import { learnTokens, NATIVE_SOL, type TokenBook } from "../src/normalize";

const TOKEN_X = "XToken111111111111111111111111111111111111111";
const TOKEN_Y = "YToken111111111111111111111111111111111111111";

function transfer(token: string, symbol: string | null, decimals: number | null): CgTransfer {
  return {
    id: `t-${token}-${symbol}`,
    type: "transfer",
    attributes: {
      token_address: token,
      symbol,
      decimals,
      amount: "1",
      amount_raw: "1000000",
      direction: "in",
      from_address: "Someone1111111111111111111111111111111111111",
      to_address: "MainWa11et1111111111111111111111111111111111",
      tx_hash: "sigLearn",
      block_timestamp: "2026-12-01T00:00:00Z",
    },
  } as unknown as CgTransfer;
}

describe("learnTokens", () => {
  it("keeps the first symbol and decimals learned for a token", () => {
    const book: TokenBook = new Map();
    learnTokens([transfer(TOKEN_X, "AAA", 6), transfer(TOKEN_X, "BBB", 9)], book);
    expect(book.get(TOKEN_X)).toEqual({ symbol: "AAA", decimals: 6 });
  });

  it("does not record a token whose transfer carries no symbol", () => {
    const book: TokenBook = new Map();
    learnTokens([transfer(TOKEN_Y, null, 6)], book);
    expect(book.has(TOKEN_Y)).toBe(false);
  });

  it("does not let a later nameless transfer be ignored in favour of a named one", () => {
    const book: TokenBook = new Map();
    learnTokens([transfer(TOKEN_Y, null, 6), transfer(TOKEN_Y, "YYY", 6)], book);
    expect(book.get(TOKEN_Y)).toEqual({ symbol: "YYY", decimals: 6 });
  });

  it("skips native SOL under the System program id", () => {
    const book: TokenBook = new Map();
    learnTokens([transfer(NATIVE_SOL, "SOL", 9)], book);
    expect(book.has(NATIVE_SOL)).toBe(false);
  });
});

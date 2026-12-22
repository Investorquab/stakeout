import { describe, expect, it } from "vitest";
import type { CgTransfer } from "../src/coingecko";
import { type TokenBook, transfersToEvents } from "../src/normalize";

const WALLET = "MainWa11et1111111111111111111111111111111111";
const OTHER = "BotWa11et22222222222222222222222222222222222";
const MINT = "AbCdEfGh1234567890IjKlMnWxYz";

function transfer(token: string): CgTransfer {
  return {
    id: "t1",
    type: "transfer",
    attributes: {
      block_number: 1,
      tx_hash: "sigX",
      direction: "in",
      token_address: token,
      amount_raw: "5000000",
      amount: "5",
      block_timestamp: "2026-12-13T00:00:00Z",
      from_address: OTHER,
      to_address: WALLET,
      name: null,
      symbol: null,
      decimals: 6,
    },
  };
}

describe("symbol label for a mint absent from the token book", () => {
  it("labels it as the first 4 characters, an ellipsis, then the last 4 characters", () => {
    const book: TokenBook = new Map();
    const [event] = transfersToEvents(WALLET, [transfer(MINT)], new Set(), book);
    if (event?.kind !== "transfer") throw new Error("expected a transfer");
    expect(event.leg.symbol).toBe("AbCd…WxYz");
    expect(event.leg.symbol).not.toContain(MINT);
  });
});

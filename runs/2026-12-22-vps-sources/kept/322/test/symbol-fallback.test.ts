import { describe, expect, it } from "vitest";
import type { CgTransfer } from "../src/coingecko";
import { walletEvents } from "../src/normalize";

const WALLET = "MainWa11et1111111111111111111111111111111111";
const OTHER = "BotWa11et22222222222222222222222222222222222";
// A mint that is not in the TokenBook and is not SOL.
const MINT = "7vfCXTJ5LwGvbTZ8dWQzWYoBPXSqBqDNLWB8u1Tr8pGp";

function transfer(): CgTransfer {
  return {
    id: "t1",
    type: "transfer",
    attributes: {
      block_number: 1,
      tx_hash: "sigUnknown",
      direction: "in",
      token_address: MINT,
      amount_raw: "5000000",
      amount: "5",
      block_timestamp: "2026-12-01T00:00:00Z",
      from_address: OTHER,
      to_address: WALLET,
      name: null,
      symbol: null,
      decimals: null,
    },
  };
}

describe("symbol for a mint missing from the token book", () => {
  it("shortens it to its first 4 and last 4 characters, never the full mint", () => {
    const events = walletEvents(WALLET, [], [transfer()], [], new Map());
    expect(events).toHaveLength(1);
    const e = events[0];
    if (e?.kind !== "transfer") throw new Error("expected a transfer");
    expect(e.leg.mint).toBe(MINT);
    expect(e.leg.symbol).toBe("7vfC…8pGp");
    expect(e.leg.symbol).not.toContain(MINT);
  });
});

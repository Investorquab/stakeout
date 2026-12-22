import { describe, expect, it } from "vitest";
import type { CgTransfer } from "../src/coingecko";
import { walletEvents } from "../src/normalize";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BOT = "BotWa11et22222222222222222222222222222222222";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

function row(id: string, amount: string, amountRaw: string): CgTransfer {
  return {
    id,
    type: "transfer",
    attributes: {
      tx_hash: `sig-${id}`,
      block_timestamp: "2026-12-01T00:00:00Z",
      direction: "out",
      from_address: MAIN,
      to_address: BOT,
      token_address: USDC,
      symbol: "USDC",
      decimals: 6,
      amount,
      amount_raw: amountRaw,
    },
  } as unknown as CgTransfer;
}

describe("transfers with no value", () => {
  it("drops a zero-amount transfer and keeps the normal one", () => {
    const transfers = [row("zero", "0", "0"), row("normal", "2", "2000000")];
    const events = walletEvents(MAIN, [], transfers, [], new Map());
    expect(events.map((e) => e.id)).toEqual(["normal"]);
    const [only] = events;
    if (only?.kind !== "transfer") throw new Error("expected a transfer");
    expect(only.leg.amount.toString()).toBe("2");
  });

  it("drops a zero amount read from amount_raw when amount is null", () => {
    const transfers = [row("zero-raw", null as never, "0"), row("normal", "2", "2000000")];
    const events = walletEvents(MAIN, [], transfers, [], new Map());
    expect(events.map((e) => e.id)).toEqual(["normal"]);
  });

  it("drops a negative-amount transfer and keeps the normal one", () => {
    const transfers = [row("negative", "-1", "-1000000"), row("normal", "2", "2000000")];
    const events = walletEvents(MAIN, [], transfers, [], new Map());
    expect(events.map((e) => e.id)).toEqual(["normal"]);
  });
});

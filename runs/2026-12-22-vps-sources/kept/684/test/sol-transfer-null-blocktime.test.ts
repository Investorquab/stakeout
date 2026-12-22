import { describe, expect, it } from "vitest";
import { type ParsedTransaction, solTransfers } from "../src/rpc";
import { fixture } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";

describe("SOL transfers without a block time", () => {
  it("produces no event when the transaction has a null blockTime", () => {
    const tx = structuredClone(fixture("sol-transfer-tx.json")) as ParsedTransaction;
    // Sanity: the same transfer is read when the block time is known.
    tx.blockTime = 1767348000;
    expect(solTransfers(MAIN, tx)).toHaveLength(1);

    tx.blockTime = null;
    const events = solTransfers(MAIN, tx);
    expect(events).toEqual([]);
    expect(events.some((e) => e.time === null)).toBe(false);
  });
});

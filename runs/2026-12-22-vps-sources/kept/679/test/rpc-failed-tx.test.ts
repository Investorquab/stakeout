import { describe, expect, it } from "vitest";
import { type ParsedTransaction, solTransfers } from "../src/rpc";
import { fixture } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";

// The fixture is a successful transaction with one system transfer of 2.5 SOL from MAIN.
const load = (): ParsedTransaction => structuredClone(fixture("sol-transfer-tx.json")) as ParsedTransaction;

describe("solTransfers skips transactions that cannot be read as transfers", () => {
  it("baseline: the untouched fixture yields the transfer", () => {
    expect(solTransfers(MAIN, load())).toHaveLength(1);
  });

  it("returns nothing for a failed transaction even with a system transfer from the wallet", () => {
    const base = load();
    const failed: ParsedTransaction = {
      ...base,
      meta: base.meta && { ...base.meta, err: { InstructionError: [0, { Custom: 1 }] } },
    };
    expect(solTransfers(MAIN, failed)).toEqual([]);
  });

  it("returns nothing when blockTime is null", () => {
    expect(solTransfers(MAIN, { ...load(), blockTime: null })).toEqual([]);
  });

  it("returns nothing without throwing when meta is null", () => {
    expect(solTransfers(MAIN, { ...load(), meta: null })).toEqual([]);
  });
});

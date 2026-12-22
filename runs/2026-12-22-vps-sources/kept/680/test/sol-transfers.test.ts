import { describe, expect, it } from "vitest";
import { type ParsedTransaction, solTransfers } from "../src/rpc";
import { fixture } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";

const base = (): ParsedTransaction => structuredClone(fixture("sol-transfer-tx.json")) as ParsedTransaction;

describe("solTransfers skips transactions that failed or lack a block time", () => {
  it("baseline: the unmodified fixture yields the wallet's SOL transfer", () => {
    expect(solTransfers(MAIN, base())).toHaveLength(1);
  });

  it("returns nothing for a failed transaction even when it has a block time", () => {
    const tx = base();
    expect(tx.blockTime).not.toBeNull();
    expect(tx.meta).not.toBeNull();
    tx.meta = { ...(tx.meta as NonNullable<ParsedTransaction["meta"]>), err: { InstructionError: [0, "Custom"] } };
    expect(solTransfers(MAIN, tx)).toEqual([]);
  });

  it("returns nothing for a successful transaction with no block time", () => {
    const tx = base();
    expect(tx.meta?.err).toBeNull();
    tx.blockTime = null;
    expect(solTransfers(MAIN, tx)).toEqual([]);
  });
});

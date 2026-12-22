import { describe, expect, it } from "vitest";
import { type ParsedTransaction, solTransfers } from "../src/rpc";

const WALLET = "MainWa11et1111111111111111111111111111111111";
const OTHER = "BotWa11et22222222222222222222222222222222222";
const SIG = "sigSolEdge";

function systemTransfer(source: string, destination: string, lamports: string) {
  return {
    program: "system",
    parsed: { type: "transfer", info: { source, destination, lamports } },
  };
}

function txWith(instructions: ParsedTransaction["transaction"]["message"]["instructions"]): ParsedTransaction {
  return {
    blockTime: 1767348000,
    meta: { err: null, innerInstructions: [] },
    transaction: { signatures: [SIG], message: { instructions } },
  };
}

describe("solTransfers ignores transfers that move no SOL or do not involve the wallet", () => {
  it("drops a zero-lamport transfer out of the wallet", () => {
    const tx = txWith([systemTransfer(WALLET, OTHER, "0")]);
    expect(solTransfers(WALLET, tx)).toEqual([]);
  });

  it("drops a transfer where the wallet is both source and destination", () => {
    const tx = txWith([systemTransfer(WALLET, WALLET, "1000000000")]);
    expect(solTransfers(WALLET, tx)).toEqual([]);
  });

  it("keeps a normal transfer while dropping the zero and self-transfer instructions beside it", () => {
    const tx = txWith([
      systemTransfer(WALLET, OTHER, "0"),
      systemTransfer(WALLET, WALLET, "1000000000"),
      systemTransfer(WALLET, OTHER, "2500000000"),
    ]);
    const out = solTransfers(WALLET, tx);
    expect(out).toHaveLength(1);
    const [t] = out;
    expect(t?.id).toBe(`${SIG}:sol:2`);
    expect(t?.direction).toBe("out");
    expect(t?.counterparty).toBe(OTHER);
    expect(t?.leg.amount.toString()).toBe("2.5");
  });
});

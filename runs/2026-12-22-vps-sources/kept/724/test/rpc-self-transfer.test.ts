import { describe, expect, it } from "vitest";
import { type ParsedTransaction, solTransfers } from "../src/rpc";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BOT = "BotWa11et22222222222222222222222222222222222";
const SIG = "selfTransferSig";

function tx(instructions: ParsedTransaction["transaction"]["message"]["instructions"]): ParsedTransaction {
  return {
    blockTime: 1767348030,
    meta: { err: null, innerInstructions: [] },
    transaction: { signatures: [SIG], message: { instructions } },
  };
}

describe("SOL transfers from Solana RPC: self transfers", () => {
  it("produces no entry for a system transfer from the wallet to itself", () => {
    const selfTransfer = {
      program: "system",
      parsed: {
        type: "transfer",
        info: { source: MAIN, destination: MAIN, lamports: "1000000000" },
      },
    };
    expect(solTransfers(MAIN, tx([selfTransfer]))).toEqual([]);
  });

  it("still produces exactly one entry for a normal transfer from the wallet to another address", () => {
    const normal = {
      program: "system",
      parsed: {
        type: "transfer",
        info: { source: MAIN, destination: BOT, lamports: "1000000000" },
      },
    };
    const selfTransfer = {
      program: "system",
      parsed: {
        type: "transfer",
        info: { source: MAIN, destination: MAIN, lamports: "1000000000" },
      },
    };
    const moves = solTransfers(MAIN, tx([selfTransfer, normal]));
    expect(moves).toHaveLength(1);
    expect(moves[0]?.direction).toBe("out");
    expect(moves[0]?.counterparty).toBe(BOT);
    expect(moves[0]?.id).toBe(`${SIG}:sol:1`);
  });
});

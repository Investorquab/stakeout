import { describe, expect, it } from "vitest";
import { type ParsedTransaction, solTransfers } from "../src/rpc";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BOT = "BotWa11et22222222222222222222222222222222222";
const SIG = "sigSolProgram";

function tx(instructions: ParsedTransaction["transaction"]["message"]["instructions"]): ParsedTransaction {
  return {
    blockTime: 1767348000,
    meta: { err: null, innerInstructions: [] },
    transaction: { signatures: [SIG], message: { instructions } },
  };
}

describe("SOL transfers only read the system program", () => {
  it("ignores an spl-token transfer that looks like a SOL transfer", () => {
    const splTransfer = {
      program: "spl-token",
      programId: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
      parsed: {
        type: "transfer",
        info: { source: MAIN, destination: BOT, lamports: "1000000000", amount: "1000000000" },
      },
    };
    expect(solTransfers(MAIN, tx([splTransfer]))).toEqual([]);
  });

  it("keeps only the real system transfers when an spl-token transfer sits beside them", () => {
    const system = {
      program: "system",
      programId: "11111111111111111111111111111111",
      parsed: {
        type: "transfer",
        info: { source: MAIN, destination: BOT, lamports: "2500000000" },
      },
    };
    const splTransfer = {
      program: "spl-token",
      programId: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
      parsed: {
        type: "transfer",
        info: { source: MAIN, destination: BOT, lamports: "1000000000", amount: "1000000000" },
      },
    };
    const events = solTransfers(MAIN, tx([system, splTransfer]));
    expect(events.map((e) => e.id)).toEqual([`${SIG}:sol:0`]);
    expect(events[0]?.leg.amount.toString()).toBe("2.5");
    expect(events[0]?.direction).toBe("out");
    expect(events[0]?.counterparty).toBe(BOT);
  });
});

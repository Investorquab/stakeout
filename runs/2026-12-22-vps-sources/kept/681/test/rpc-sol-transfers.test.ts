import { describe, expect, it } from "vitest";
import { type ParsedTransaction, solTransfers } from "../src/rpc";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BOT = "BotWa11et22222222222222222222222222222222222";
const SIG = "sigRpcGuard";

/** A transaction in which MAIN sends 2.5 SOL to BOT with the system program. */
function transferTx(overrides: Partial<ParsedTransaction> = {}): ParsedTransaction {
  return {
    blockTime: 1767348000,
    meta: { err: null, innerInstructions: [] },
    transaction: {
      signatures: [SIG],
      message: {
        instructions: [
          {
            program: "system",
            parsed: {
              type: "transfer",
              info: { source: MAIN, destination: BOT, lamports: "2500000000" },
            },
          },
        ],
      },
    },
    ...overrides,
  };
}

describe("solTransfers guards on failed and metaless transactions", () => {
  it("reads the same transfer when the transaction succeeded (control)", () => {
    const events = solTransfers(MAIN, transferTx());
    expect(events).toHaveLength(1);
    expect(events[0]?.direction).toBe("out");
    expect(events[0]?.leg.amount.toString()).toBe("2.5");
  });

  it("returns nothing for a failed transaction even when it holds a system transfer from the wallet", () => {
    const tx = transferTx({ meta: { err: { InstructionError: [0, { Custom: 1 }] }, innerInstructions: [] } });
    expect(solTransfers(MAIN, tx)).toEqual([]);
  });

  it("returns nothing, without throwing, when the transaction has no meta", () => {
    const tx = transferTx({ meta: null });
    expect(() => solTransfers(MAIN, tx)).not.toThrow();
    expect(solTransfers(MAIN, tx)).toEqual([]);
  });
});

import { describe, expect, it } from "vitest";
import { type ParsedTransaction, solTransfers } from "../src/rpc";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BOT = "BotWa11et22222222222222222222222222222222222";
const SIG = "sigTwoTransfers";

// Instruction 0 and instruction 2 are qualifying system transfers; instruction 1 is not, so the
// index of the second transfer is 2, not 1.
function twoTransferTx(): ParsedTransaction {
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
              info: { source: MAIN, destination: BOT, lamports: "1000000000" },
            },
          },
          {
            program: "spl-token",
            parsed: { type: "transfer", info: { source: MAIN, destination: BOT, amount: "5" } },
          },
          {
            program: "system",
            parsed: {
              type: "transfer",
              info: { source: BOT, destination: MAIN, lamports: "500000000" },
            },
          },
        ],
      },
    },
  };
}

describe("SOL transfer event ids", () => {
  it("derive from the signature and the instruction index, one per transfer", () => {
    const events = solTransfers(MAIN, twoTransferTx());
    expect(events.map((e) => e.id)).toEqual([`${SIG}:sol:0`, `${SIG}:sol:2`]);
    const [first, second] = events;
    expect(first?.id).not.toBe("");
    expect(second?.id).not.toBe("");
    expect(first?.id).not.toBe(second?.id);
    expect(first?.direction).toBe("out");
    expect(second?.direction).toBe("in");
  });
});

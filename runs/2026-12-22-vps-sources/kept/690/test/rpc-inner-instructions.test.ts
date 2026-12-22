import { describe, expect, it } from "vitest";
import { type ParsedTransaction, solTransfers } from "../src/rpc";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BOT = "BotWa11et22222222222222222222222222222222222";
const SYSTEM = "11111111111111111111111111111111";

type InnerGroups = NonNullable<NonNullable<ParsedTransaction["meta"]>["innerInstructions"]>;

function cpiTx(inner: InnerGroups): ParsedTransaction {
  return {
    blockTime: 1767348000,
    meta: { err: null, innerInstructions: inner },
    transaction: {
      signatures: ["innerSig"],
      message: {
        // A token-program instruction at top level; it is not a system transfer.
        instructions: [{ program: "spl-token", programId: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", parsed: { type: "transfer", info: {} } }],
      },
    },
  };
}

describe("SOL transfers that appear only as inner (CPI) instructions", () => {
  it("reads a system transfer from the wallet found only in meta.innerInstructions", () => {
    const tx = cpiTx([
      {
        instructions: [
          {
            program: "system",
            programId: SYSTEM,
            parsed: {
              type: "transfer",
              info: { source: MAIN, destination: BOT, lamports: "2500000000" },
            },
          },
        ],
      },
    ]);
    const moves = solTransfers(MAIN, tx);
    expect(moves).toHaveLength(1);
    const [t] = moves;
    expect(t?.kind).toBe("transfer");
    expect(t?.direction).toBe("out");
    expect(t?.counterparty).toBe(BOT);
    expect(t?.leg.amount.toString()).toBe("2.5");
    // Top-level instruction is index 0, so the inner transfer is index 1 in the combined list.
    expect(t?.id).toBe("innerSig:sol:1");
  });

  it("returns nothing when an inner instruction wraps SOL, even beside a system transfer", () => {
    const tx = cpiTx([
      {
        instructions: [
          {
            program: "system",
            programId: SYSTEM,
            parsed: {
              type: "transfer",
              info: { source: MAIN, destination: BOT, lamports: "2500000000" },
            },
          },
          { program: "spl-token", parsed: { type: "syncNative", info: {} } },
        ],
      },
    ]);
    expect(solTransfers(MAIN, tx)).toEqual([]);
  });
});

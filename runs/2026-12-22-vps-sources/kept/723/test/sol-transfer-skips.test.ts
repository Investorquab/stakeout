import { describe, expect, it } from "vitest";
import { type ParsedTransaction, solTransfers } from "../src/rpc";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BOT = "BotWa11et22222222222222222222222222222222222";

describe("SOL transfers that must not be recorded", () => {
  it("skips a zero-lamport transfer to another address and a self-transfer of SOL", () => {
    const tx: ParsedTransaction = {
      blockTime: 1767348000,
      meta: { err: null },
      transaction: {
        signatures: ["sigSkip"],
        message: {
          instructions: [
            {
              program: "system",
              parsed: { type: "transfer", info: { source: MAIN, destination: BOT, lamports: "0" } },
            },
            {
              program: "system",
              parsed: { type: "transfer", info: { source: MAIN, destination: MAIN, lamports: "1000000" } },
            },
          ],
        },
      },
    };
    expect(solTransfers(MAIN, tx)).toEqual([]);
  });
});

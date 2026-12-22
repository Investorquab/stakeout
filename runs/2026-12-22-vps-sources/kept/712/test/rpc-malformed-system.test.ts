import { SOL_MINT } from "@owo/core";
import { describe, expect, it } from "vitest";
import { type ParsedTransaction, solTransfers } from "../src/rpc";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BOT = "BotWa11et22222222222222222222222222222222222";

describe("SOL transfers with a malformed system instruction", () => {
  it("skips a system instruction with no parsed body and keeps the valid transfer", () => {
    const tx: ParsedTransaction = {
      blockTime: 1767348000,
      meta: { err: null },
      transaction: {
        signatures: ["sigMalformed"],
        message: {
          instructions: [
            { program: "system" },
            {
              program: "system",
              parsed: {
                type: "transfer",
                info: { source: MAIN, destination: BOT, lamports: 2_500_000_000 },
              },
            },
          ],
        },
      },
    };
    expect(() => solTransfers(MAIN, tx)).not.toThrow();
    const events = solTransfers(MAIN, tx);
    expect(events).toHaveLength(1);
    const [t] = events;
    expect(t?.id).toBe("sigMalformed:sol:1");
    expect(t?.direction).toBe("out");
    expect(t?.counterparty).toBe(BOT);
    expect(t?.leg.mint).toBe(SOL_MINT);
    expect(t?.leg.amount.toString()).toBe("2.5");
  });
});

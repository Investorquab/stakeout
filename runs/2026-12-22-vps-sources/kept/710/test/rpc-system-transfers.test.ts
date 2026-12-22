import { describe, expect, it } from "vitest";
import { solTransfers } from "../src/rpc";
import { fixture } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BOT = "BotWa11et22222222222222222222222222222222222";

describe("solTransfers ignores non-transfer system instructions", () => {
  it("skips a createAccount funded by the wallet and keeps only the real transfer", () => {
    const base = structuredClone(fixture("sol-transfer-tx.json")) as {
      transaction: { message: { instructions: unknown[] } };
    };
    base.transaction.message.instructions.push({
      program: "system",
      programId: "11111111111111111111111111111111",
      parsed: {
        type: "createAccount",
        info: {
          source: MAIN,
          newAccount: "NewAcct1111111111111111111111111111111111111",
          lamports: 2039280,
          space: 165,
          owner: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
        },
      },
    });

    const events = solTransfers(MAIN, base as never);

    expect(events).toHaveLength(1);
    const [t] = events;
    expect(t?.kind).toBe("transfer");
    expect(t?.leg.amount.toString()).toBe("2.5");
    expect(t?.direction).toBe("out");
    expect(t?.counterparty).toBe(BOT);
    expect(events.some((e) => e.counterparty === "")).toBe(false);
  });
});

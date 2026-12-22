import { describe, expect, it } from "vitest";
import { type ParsedTransaction, solTransfers } from "../src/rpc";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BOT = "BotWa11et22222222222222222222222222222222222";
const OTHER_A = "OtherA11et3333333333333333333333333333333333";
const OTHER_B = "OtherB11et4444444444444444444444444444444444";

describe("solTransfers ignores transfers that do not involve the wallet", () => {
  it("drops a system transfer between two other accounts but keeps the wallet's own transfers", () => {
    const tx: ParsedTransaction = {
      blockTime: 1767348000,
      meta: { err: null },
      transaction: {
        signatures: ["sigUnrelated"],
        message: {
          instructions: [
            {
              program: "system",
              parsed: {
                type: "transfer",
                info: { source: MAIN, destination: BOT, lamports: "2500000000" },
              },
            },
            {
              program: "system",
              parsed: {
                type: "transfer",
                info: { source: OTHER_A, destination: OTHER_B, lamports: "1000000000" },
              },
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

    const moves = solTransfers(MAIN, tx);
    expect(moves.map((m) => m.direction)).toEqual(["out", "in"]);
    expect(moves.map((m) => m.counterparty)).toEqual([BOT, BOT]);
    expect(moves.every((m) => m.sig === "sigUnrelated")).toBe(true);
    expect(moves.some((m) => m.counterparty === OTHER_A || m.counterparty === OTHER_B)).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { solTransfers } from "../src/rpc";
import { fixture } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const OTHER = "SplTokenDest11111111111111111111111111111111";

describe("SOL transfers only read the system program", () => {
  it("ignores an spl-token transfer that looks like a SOL transfer", () => {
    const base = solTransfers(MAIN, fixture("sol-transfer-tx.json") as never);
    expect(base.length).toBeGreaterThan(0);

    const tx = structuredClone(fixture("sol-transfer-tx.json")) as {
      transaction: { message: { instructions: unknown[] } };
    };
    tx.transaction.message.instructions.push({
      program: "spl-token",
      parsed: {
        type: "transfer",
        info: { source: MAIN, destination: OTHER, lamports: "1000000000" },
      },
    });

    const withSpl = solTransfers(MAIN, tx as never);
    expect(withSpl).toEqual(base);
    expect(withSpl.some((e) => e.counterparty === OTHER)).toBe(false);
  });
});

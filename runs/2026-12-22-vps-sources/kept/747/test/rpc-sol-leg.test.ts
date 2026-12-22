import { SOL_MINT } from "@owo/core";
import { describe, expect, it } from "vitest";
import { solTransfers } from "../src/rpc";
import { fixture } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BOT = "BotWa11et22222222222222222222222222222222222";

describe("SOL transfer leg from Solana RPC", () => {
  it("labels a system transfer leg as SOL with the native SOL mint", () => {
    const tx = fixture("sol-transfer-tx.json") as never;
    const [t] = solTransfers(MAIN, tx);
    expect(t).toBeDefined();
    expect(t?.leg.symbol).toBe("SOL");
    expect(t?.leg.mint).toBe(SOL_MINT);
    expect(t?.leg.amount.toString()).toBe("2.5");
    expect(t?.direction).toBe("out");
    expect(t?.counterparty).toBe(BOT);
  });
});

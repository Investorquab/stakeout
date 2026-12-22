import { describe, expect, it } from "vitest";
import { solTransfers } from "../src/rpc";
import { fixture } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BOT = "BotWa11et22222222222222222222222222222222222";

describe("SOL transfer legs from Solana RPC carry an explicit missing price", () => {
  it("marks the outgoing leg's price as missing", () => {
    const tx = fixture("sol-transfer-tx.json") as never;
    const [t] = solTransfers(MAIN, tx);
    expect(t?.direction).toBe("out");
    expect(t?.leg.price).toEqual({ kind: "missing" });
  });

  it("marks the incoming leg's price as missing", () => {
    const tx = fixture("sol-transfer-tx.json") as never;
    const [t] = solTransfers(BOT, tx);
    expect(t?.direction).toBe("in");
    expect(t?.leg.price).toEqual({ kind: "missing" });
  });
});

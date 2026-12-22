import { describe, expect, it } from "vitest";
import { solTransfers } from "../src/rpc";
import { fixture } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";

describe("SOL transfers from Solana RPC carry no price", () => {
  it("marks the system transfer leg's price as exactly missing", () => {
    const tx = fixture("sol-transfer-tx.json") as never;
    const [t] = solTransfers(MAIN, tx);
    expect(t).toBeDefined();
    expect(t?.leg.price).toEqual({ kind: "missing" });
    expect(t?.leg.price.kind).toBe("missing");
  });
});

import { describe, expect, it } from "vitest";
import { solTransfers } from "../src/rpc";
import { fixture } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";

describe("SOL transfers from Solana RPC: event kind", () => {
  it("returns every system transfer to or from the wallet as a transfer event", () => {
    const tx = fixture("sol-transfer-tx.json") as never;
    const events = solTransfers(MAIN, tx);
    expect(events.length).toBeGreaterThan(0);
    for (const e of events) {
      expect(e).toMatchObject({ kind: "transfer", wallet: MAIN });
      expect(e.kind).toBe("transfer");
    }
  });
});

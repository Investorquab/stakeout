import { SOL_MINT } from "@owo/core";
import { describe, expect, it } from "vitest";
import { type ParsedTransaction, solTransfers } from "../src/rpc";

const WALLET = "MainWa11et1111111111111111111111111111111111";
const PEER = "PeerWa11et3333333333333333333333333333333333";
const SIG = "innerOnlySig111111111111111111111111111111111111111111111111111111111111";

// The system transfers exist only under meta.innerInstructions; the top level holds an unrelated program call.
function txWithInnerOnlyTransfers(): ParsedTransaction {
  return {
    blockTime: 1767348000,
    meta: {
      err: null,
      innerInstructions: [
        {
          instructions: [
            { program: "system", parsed: { type: "transfer", info: { source: WALLET, destination: PEER, lamports: 2_500_000_000 } } },
          ],
        },
        {
          instructions: [
            { program: "system", parsed: { type: "transfer", info: { source: PEER, destination: WALLET, lamports: 1_000_000_000 } } },
          ],
        },
      ],
    },
    transaction: {
      signatures: [SIG],
      message: {
        instructions: [{ program: "spl-token", parsed: { type: "transferChecked", info: {} } }],
      },
    },
  };
}

describe("solTransfers reads inner instructions", () => {
  it("returns a SOL transfer that appears only under meta.innerInstructions", () => {
    const tx = txWithInnerOnlyTransfers();
    const transfers = solTransfers(WALLET, tx);
    expect(transfers).toHaveLength(2);

    const out = transfers[0];
    expect(out?.kind).toBe("transfer");
    expect(out?.id).toBe(`${SIG}:sol:1`);
    expect(out?.wallet).toBe(WALLET);
    expect(out?.sig).toBe(SIG);
    expect(out?.time).toBe(1767348000);
    expect(out?.direction).toBe("out");
    expect(out?.counterparty).toBe(PEER);
    expect(out?.leg.mint).toBe(SOL_MINT);
    expect(out?.leg.symbol).toBe("SOL");
    expect(out?.leg.amount.toString()).toBe("2.5");

    const inbound = transfers[1];
    expect(inbound?.id).toBe(`${SIG}:sol:2`);
    expect(inbound?.direction).toBe("in");
    expect(inbound?.counterparty).toBe(PEER);
    expect(inbound?.leg.amount.toString()).toBe("1");
  });
});

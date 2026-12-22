import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { fetchWallet } from "../src/group";
import type { ParsedTransaction, SignatureInfo, SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const W = "MainWa11et1111111111111111111111111111111111";
const OUT_TO = "OutDest11111111111111111111111111111111111";
const IN_FROM = "InSource1111111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

function systemTransfer(sig: string, source: string, destination: string, lamports: string): ParsedTransaction {
  return {
    blockTime: 1_000_000,
    meta: { err: null, innerInstructions: [] },
    transaction: {
      signatures: [sig],
      message: {
        instructions: [
          {
            program: "system",
            programId: "11111111111111111111111111111111",
            parsed: { type: "transfer", info: { source, destination, lamports } },
          },
        ],
      },
    },
  };
}

describe("SOL moves read for a wallet", () => {
  it("reads one SOL transfer per non-trade signature, up to maxSolTx, newest first", async () => {
    // CoinGecko returns no trades or transfers, so every signature is a non-trade signature.
    server = await standIn(() => ({ json: { data: [], meta: { next_cursor: null } } }));
    const cg = new CoinGecko({ apiKey: "test", plan: "pro", baseUrl: server.url, retry: noWait });

    const sigs: SignatureInfo[] = [
      { signature: "sigB", blockTime: 1_000_003, err: null },
      { signature: "sigC", blockTime: 1_000_002, err: null },
      { signature: "sigD", blockTime: 1_000_001, err: null },
    ];
    const txs: Record<string, ParsedTransaction> = {
      sigB: systemTransfer("sigB", W, OUT_TO, "2000000000"),
      sigC: systemTransfer("sigC", IN_FROM, W, "500000000"),
      sigD: systemTransfer("sigD", W, OUT_TO, "1000000000"),
    };
    const requested: string[] = [];
    const rpc = {
      signaturesUpTo: async () => ({ list: sigs, complete: true }),
      transaction: async (signature: string) => {
        requested.push(signature);
        return txs[signature] ?? null;
      },
    } as unknown as SolanaRpc;

    const raw = await fetchWallet(cg, rpc, W, { fromMs: 0, toMs: 2_000_000_000, maxSolTx: 2 });

    // Only the two newest non-trade signatures are read from RPC.
    expect(requested).toEqual(["sigB", "sigC"]);
    // One entry per read signature, with the expected amount and counterparty.
    expect(raw.sol).toHaveLength(2);
    expect(raw.sol[0]).toMatchObject({ kind: "transfer", sig: "sigB", direction: "out", counterparty: OUT_TO });
    expect(String(raw.sol[0]?.leg.amount)).toBe("2");
    expect(raw.sol[1]).toMatchObject({ kind: "transfer", sig: "sigC", direction: "in", counterparty: IN_FROM });
    expect(String(raw.sol[1]?.leg.amount)).toBe("0.5");
    // Three non-trade signatures exist and only two were read, so the read is marked incomplete.
    expect(raw.solComplete).toBe(false);
  });
});

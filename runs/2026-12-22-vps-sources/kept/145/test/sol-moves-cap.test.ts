// fetchWallet must read the newest maxSolTx non-trade transactions over RPC and turn each into its SOL transfers.
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { fetchWallet } from "../src/group";
import type { ParsedTransaction, SolanaRpc, SignatureInfo } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const W = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";
const DEST = "Dest1nation11111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

// Signatures are listed newest first: s0 is the newest.
const sigs: SignatureInfo[] = Array.from({ length: 6 }, (_, i) => ({
  signature: `s${i}`,
  blockTime: 1_000_000 - i,
  err: null,
}));

// Transaction s<i> moves (i + 1) SOL from the wallet to DEST.
function txFor(sig: string): ParsedTransaction {
  const i = Number(sig.slice(1));
  return {
    blockTime: 1_000_000 - i,
    meta: { err: null },
    transaction: {
      signatures: [sig],
      message: {
        instructions: [
          {
            program: "system",
            parsed: {
              type: "transfer",
              info: { source: W, destination: DEST, lamports: String((i + 1) * 1_000_000_000) },
            },
          },
        ],
      },
    },
  };
}

describe("SOL moves over RPC", () => {
  it("reads transactions for the newest maxSolTx signatures and keeps their transfers", async () => {
    server = await standIn(() => ({ json: { data: [], meta: { next_cursor: null } } }));
    const cg = new CoinGecko({ apiKey: "test", plan: "pro", baseUrl: server.url, retry: noWait });
    const read: string[] = [];
    const rpc = {
      signaturesUpTo: async () => ({ list: sigs, complete: true }),
      transaction: async (sig: string) => {
        read.push(sig);
        return txFor(sig);
      },
    } as unknown as SolanaRpc;

    const raw = await fetchWallet(cg, rpc, W, { fromMs: 0, toMs: 2_000_000_000, maxSolTx: 3 });

    // Exactly the newest three non-trade signatures, each read once; the older three are not read.
    expect(read).toEqual(["s0", "s1", "s2"]);
    // One SOL transfer per read transaction, with the amounts of those transactions (1, 2, 3 SOL).
    expect(raw.sol).toHaveLength(3);
    expect(raw.sol.map((e) => e.sig)).toEqual(["s0", "s1", "s2"]);
    expect(raw.sol.map((e) => Number(e.leg.amount.toString()))).toEqual([1, 2, 3]);
    expect(raw.sol.every((e) => e.kind === "transfer" && e.direction === "out" && e.counterparty === DEST)).toBe(true);
    expect(raw.solComplete).toBe(false);
  });
});

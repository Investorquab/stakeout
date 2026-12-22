// A trade's own transaction is already read through CoinGecko, so SOL reads must skip it
// and must not count it against the SOL cap.
import { afterEach, describe, expect, it } from "vitest";
import type { ParsedTransaction, SignatureInfo, SolanaRpc } from "../src/rpc";
import { CoinGecko } from "../src/coingecko";
import { fetchWallet } from "../src/group";
import { type StandIn, standIn } from "./stand-in";

const W = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";
const DEST = "Dest1111111111111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

/** A system transfer of 1 SOL from the wallet, in a transaction with the given signature. */
const outgoing = (sig: string): ParsedTransaction => ({
  blockTime: 1_000,
  meta: { err: null },
  transaction: {
    signatures: [sig],
    message: {
      instructions: [
        {
          program: "system",
          parsed: { type: "transfer", info: { source: W, destination: DEST, lamports: "1000000000" } },
        },
      ],
    },
  },
});

describe("SOL reads skip the wallet's trade transactions", () => {
  it("never reads a trade's transaction and counts only the non-trade signatures against the cap", async () => {
    server = await standIn((url) => {
      if (url.pathname.endsWith("/trades")) {
        return {
          json: {
            data: [{ id: "T1", type: "trade", attributes: { tx_hash: "T1" } }],
            meta: { next_cursor: null },
          },
        };
      }
      return { json: { data: [], meta: { next_cursor: null } } };
    });
    const cg = new CoinGecko({ apiKey: "test", plan: "pro", baseUrl: server.url, retry: noWait });

    // Newest first: the trade's signature sits among three other signatures.
    const list: SignatureInfo[] = ["T1", "a", "b", "c"].map((signature, i) => ({
      signature,
      blockTime: 1_000 - i,
      err: null,
    }));
    const transactionCalls: string[] = [];
    const rpc = {
      signaturesUpTo: async () => ({ list, complete: true }),
      transaction: async (signature: string) => {
        transactionCalls.push(signature);
        return outgoing(signature);
      },
    } as unknown as SolanaRpc;

    const raw = await fetchWallet(cg, rpc, W, { fromMs: 0, toMs: 86_400_000, maxSolTx: 3 });

    // The trade's transaction is not read; the three others are.
    expect(transactionCalls).not.toContain("T1");
    expect(transactionCalls).toEqual(["a", "b", "c"]);
    // No SOL transfer comes from the trade's transaction.
    expect(raw.sol.map((t) => t.sig).sort()).toEqual(["a", "b", "c"]);
    // Three non-trade signatures equal the cap exactly, so the read is complete.
    expect(raw.solComplete).toBe(true);
  }, 5000);
});

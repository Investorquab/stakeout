// fetchWallet must pass the SOL signature window to RPC in unix seconds, not milliseconds.
import { afterEach, describe, expect, it } from "vitest";
import { fetchWallet } from "../src/group";
import { CoinGecko } from "../src/coingecko";
import type { SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const W = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("SOL signature window", () => {
  it("passes from and to to signaturesUpTo in unix seconds", async () => {
    server = await standIn(() => ({ json: { data: [], meta: { next_cursor: null } } }));
    const cg = new CoinGecko({ apiKey: "test", plan: "pro", baseUrl: server.url, retry: noWait });
    const calls: Array<[string, number, number, number]> = [];
    const rpc = {
      signaturesUpTo: async (address: string, fromSec: number, toSec: number, limit: number) => {
        calls.push([address, fromSec, toSec, limit]);
        return { list: [], complete: true };
      },
      transaction: async () => null,
    } as unknown as SolanaRpc;

    const fromMs = 1_600_000_000_000;
    const toMs = 1_700_000_000_000;
    await fetchWallet(cg, rpc, W, { fromMs, toMs, maxSolTx: 10 });

    expect(calls).toHaveLength(1);
    const [address, fromSec, toSec] = calls[0] as [string, number, number, number];
    expect(address).toBe(W);
    expect(fromSec).toBe(Math.floor(fromMs / 1000));
    expect(fromSec).toBe(1_600_000_000);
    expect(toSec).toBe(Math.floor(toMs / 1000));
    expect(toSec).toBe(1_700_000_000);
  });
});

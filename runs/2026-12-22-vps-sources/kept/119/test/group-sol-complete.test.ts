// When SOL moves are not read from RPC, nothing was left unread: solComplete must stay true.
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { fetchWallet } from "../src/group";
import { SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const W = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

// CoinGecko answers every window with no trades and no transfers.
async function emptyCoinGecko(): Promise<CoinGecko> {
  server = await standIn(() => ({ json: { data: [], meta: { next_cursor: null } } }));
  return new CoinGecko({ apiKey: "test", plan: "pro", baseUrl: server.url, retry: noWait });
}

describe("fetchWallet SOL completeness when SOL is not read", () => {
  it("reports solComplete true and no SOL moves when there is no RPC client", async () => {
    const cg = await emptyCoinGecko();
    const raw = await fetchWallet(cg, null, W, { fromMs: 0, toMs: 2_000_000_000 });
    expect(raw.solComplete).toBe(true);
    expect(raw.sol).toEqual([]);
  });

  it("reports solComplete true, no SOL moves, and no RPC calls when readSol is false", async () => {
    const cg = await emptyCoinGecko();
    const rpc = new SolanaRpc(server?.url ?? "", { retry: noWait });
    const raw = await fetchWallet(cg, rpc, W, { fromMs: 0, toMs: 2_000_000_000, readSol: false });
    expect(raw.solComplete).toBe(true);
    expect(raw.sol).toEqual([]);
    expect(rpc.calls).toBe(0);
  });
});

import { describe, expect, it } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { fetchWallet } from "../src/group";

const MAIN = "MainWa11et1111111111111111111111111111111111";

interface Call {
  method: "walletTrades" | "walletTransfers";
  network: string;
  address: string;
}

/** A CoinGecko stand-in that records the network each history read asks for. */
function stubCoinGecko(): { cg: CoinGecko; calls: Call[] } {
  const calls: Call[] = [];
  const cg = {
    async walletTrades(network: string, address: string) {
      calls.push({ method: "walletTrades", network, address });
      return [];
    },
    async walletTransfers(network: string, address: string) {
      calls.push({ method: "walletTransfers", network, address });
      return [];
    },
  };
  return { cg: cg as unknown as CoinGecko, calls };
}

describe("fetchWallet network selection", () => {
  it("defaults to solana when no network is given", async () => {
    const { cg, calls } = stubCoinGecko();
    await fetchWallet(cg, null, MAIN, { fromMs: 0, toMs: 86_400_000 });
    expect(calls.map((c) => [c.method, c.network])).toEqual([
      ["walletTrades", "solana"],
      ["walletTransfers", "solana"],
    ]);
  });

  it("passes an explicit network through to both history reads", async () => {
    const { cg, calls } = stubCoinGecko();
    await fetchWallet(cg, null, MAIN, { network: "ethereum", fromMs: 0, toMs: 86_400_000 });
    expect(calls.map((c) => [c.method, c.network])).toEqual([
      ["walletTrades", "ethereum"],
      ["walletTransfers", "ethereum"],
    ]);
  });
});

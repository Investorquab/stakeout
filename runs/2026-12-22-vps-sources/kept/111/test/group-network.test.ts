import { describe, expect, it } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { fetchWallet } from "../src/group";

const MAIN = "MainWa11et1111111111111111111111111111111111";

/** A CoinGecko stand-in that records the network each wallet call was made for. */
function recordingCoinGecko() {
  const networks: Array<{ call: string; network: string }> = [];
  const cg = {
    async walletTrades(network: string) {
      networks.push({ call: "trades", network });
      return [];
    },
    async walletTransfers(network: string) {
      networks.push({ call: "transfers", network });
      return [];
    },
  };
  return { cg: cg as unknown as CoinGecko, networks };
}

describe("fetchWallet network", () => {
  it("defaults to solana for both trades and transfers when no network is given", async () => {
    const { cg, networks } = recordingCoinGecko();
    await fetchWallet(cg, null, MAIN, { fromMs: 0, toMs: 1_000 });
    expect(networks).toEqual([
      { call: "trades", network: "solana" },
      { call: "transfers", network: "solana" },
    ]);
  });

  it("forwards an explicit network to both trades and transfers", async () => {
    const { cg, networks } = recordingCoinGecko();
    await fetchWallet(cg, null, MAIN, { fromMs: 0, toMs: 1_000, network: "ethereum" });
    expect(networks).toEqual([
      { call: "trades", network: "ethereum" },
      { call: "transfers", network: "ethereum" },
    ]);
  });
});

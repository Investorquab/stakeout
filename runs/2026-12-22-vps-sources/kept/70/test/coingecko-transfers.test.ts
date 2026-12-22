import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { type StandIn, standIn } from "./stand-in";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
const MAIN = "MainWa11et1111111111111111111111111111111111";

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("CoinGecko walletTransfers request", () => {
  it("requests the wallet transfers path for the network and address, with the window applied", async () => {
    server = await standIn(() => ({ json: { data: [] } }));
    const cg = new CoinGecko({
      apiKey: "k",
      plan: "pro",
      baseUrl: server.url,
      retry: noWait,
      now: () => Date.parse("2027-01-01T00:00:00Z"),
    });
    const from = Date.parse("2026-01-01T00:00:00Z");
    await cg.walletTransfers("solana", MAIN, from, from + 10 * 86_400_000);

    // The mocked endpoint must actually have been called; an empty path would miss this.
    expect(server.hits).toHaveLength(1);
    expect(server.hits[0]?.path).toBe(`/onchain/networks/solana/wallets/${MAIN}/transfers`);
    expect(server.hits[0]?.query.get("from")).toBe("2026-01-01T00:00");
    expect(server.hits[0]?.query.get("to")).toBe("2026-01-11T00:00");
    expect(server.hits[0]?.query.get("per_page")).toBe("300");
    expect(server.hits[0]?.query.has("include_anomalous")).toBe(false);
  });
});

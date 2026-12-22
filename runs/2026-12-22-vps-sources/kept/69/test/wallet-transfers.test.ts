import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko, type CgTransfer, isoMinute } from "../src/coingecko";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("CoinGecko walletTransfers", () => {
  it("returns the transfer items from the response and requests the wallet transfers window", async () => {
    const items: CgTransfer[] = [
      {
        id: "xfer-1",
        type: "transfer",
        attributes: {
          block_number: 100,
          tx_hash: "sigT1",
          direction: "in",
          token_address: "So11111111111111111111111111111111111111112",
          amount_raw: "1000000000",
          amount: "1",
          block_timestamp: "2026-01-02T00:00:00Z",
          from_address: "Other1111111111111111111111111111111111111",
          to_address: MAIN,
          name: "Wrapped SOL",
          symbol: "SOL",
          decimals: 9,
        },
      },
    ];
    server = await standIn(() => ({ json: { data: items, meta: { next_cursor: null } } }));
    const cg = new CoinGecko({
      apiKey: "k",
      plan: "pro",
      baseUrl: server.url,
      retry: noWait,
      now: () => Date.parse("2027-01-01T00:00:00Z"),
    });
    const from = Date.parse("2026-01-01T00:00:00Z");
    const to = from + 10 * 86_400_000;

    const transfers = await cg.walletTransfers("solana", MAIN, from, to);

    expect(transfers).toEqual(items);
    expect(server.hits).toHaveLength(1);
    expect(server.hits[0]?.path).toBe(`/onchain/networks/solana/wallets/${MAIN}/transfers`);
    expect(server.hits[0]?.query.get("from")).toBe(isoMinute(from));
    expect(server.hits[0]?.query.get("to")).toBe(isoMinute(to));
    expect(server.hits[0]?.query.get("per_page")).toBe("300");
  });
});

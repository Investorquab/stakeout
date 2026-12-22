import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { type StandIn, standIn } from "./stand-in";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

/** Addresses listed in a `/tokens/multi/<csv>` request path. */
const addressesIn = (path: string): string[] => (path.split("/").at(-1) ?? "").split(",");

describe("CoinGecko token lookups in batches of 30", () => {
  it("splits 65 addresses into 3 requests of at most 30, covering each address once", async () => {
    const input = Array.from({ length: 65 }, (_, i) => `Tok${String(i).padStart(3, "0")}`);
    server = await standIn((url) => {
      const batch = addressesIn(url.pathname);
      return {
        json: {
          data: batch.map((address) => ({
            id: address,
            attributes: { address, name: null, symbol: null, decimals: null },
          })),
        },
      };
    });
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });

    const tokens = await cg.tokens("solana", input);

    expect(server.hits).toHaveLength(3);
    for (const hit of server.hits) {
      expect(hit.path).toContain("/tokens/multi/");
      expect(addressesIn(hit.path).length).toBeLessThanOrEqual(30);
    }

    const requested = server.hits.flatMap((hit) => addressesIn(hit.path));
    expect(requested).toHaveLength(input.length);
    expect(new Set(requested).size).toBe(requested.length);
    expect([...requested].sort()).toEqual([...input].sort());

    // Each stub batch answers with one row per requested address, so the total matches the input.
    expect(tokens).toHaveLength(input.length);
    expect(new Set(tokens.map((t) => t.attributes.address))).toEqual(new Set(input));
  });
});

import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { type StandIn, standIn } from "./stand-in";

const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("tokens() batch request", () => {
  it("joins several addresses with a comma in one request and returns tokens for each", async () => {
    server = await standIn((url) => {
      const addrs = (url.pathname.split("/tokens/multi/")[1] ?? "").split(",");
      return {
        json: {
          data: addrs.map((address) => ({
            id: address,
            attributes: { address, name: address, symbol: address.slice(0, 4), decimals: 6 },
          })),
        },
      };
    });
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    const tokens = await cg.tokens("solana", [BONK, USDC]);

    expect(server.hits).toHaveLength(1);
    expect(server.hits[0]?.path).toBe(`/onchain/networks/solana/tokens/multi/${BONK},${USDC}`);
    const addresses = tokens.map((t) => t.attributes.address);
    expect(addresses).toContain(BONK);
    expect(addresses).toContain(USDC);
    expect(tokens).toHaveLength(2);
  });
});

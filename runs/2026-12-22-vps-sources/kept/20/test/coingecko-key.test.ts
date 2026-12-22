import { describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";

describe("CoinGecko API key guard", () => {
  it("refuses to start without a key, naming the missing key", () => {
    expect(() => new CoinGecko({ apiKey: "", plan: "pro" })).toThrow("CoinGecko API key is missing");
  });
});

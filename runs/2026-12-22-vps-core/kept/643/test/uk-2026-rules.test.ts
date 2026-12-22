import { describe, expect, it } from "vitest";
import { uk2026 } from "../src/packs/uk-2026";

describe("UK 2026 to 2027 rule list", () => {
  it("lists the rules in order, with the expected ids", () => {
    expect(uk2026.rules.map((r) => r.id)).toEqual([
      "uk-swap",
      "uk-pool",
      "same-day",
      "thirty-day",
      "pool",
      "gbp-rate",
      "uk-rates",
      "uk-losses",
      "uk-income",
    ]);
  });

  it("has its rules populated, not empty", () => {
    expect(uk2026.rules.length).toBeGreaterThan(0);
  });

  it("gives uk-swap its text, source and gov-hosted URL", () => {
    const swap = uk2026.rules.find((r) => r.id === "uk-swap");
    expect(swap).toBeDefined();
    expect(swap?.text).toBe("Exchanging one token for another is a disposal.");
    expect(swap?.source).toBe("HMRC Cryptoassets Manual, CRYPTO22100");
    expect(swap?.url).toBe("https://www.gov.uk/hmrc-internal-manuals/cryptoassets-manual/crypto22100");
  });
});

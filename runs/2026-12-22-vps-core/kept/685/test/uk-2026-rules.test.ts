import { describe, expect, it } from "vitest";
import { uk2026 } from "../src/packs/uk-2026";

describe("UK 2026 rule ids", () => {
  it("gives every rule a non-empty, unique id", () => {
    const ids = uk2026.rules.map((r) => r.id);
    for (const id of ids) {
      expect(id.trim(), `empty rule id in ${JSON.stringify(ids)}`).not.toBe("");
    }
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("keeps the uk-income note with its text, source and url", () => {
    const note = uk2026.rules.find((r) => r.id === "uk-income");
    expect(note).toBeDefined();
    expect(note?.text).toBe(
      "Tokens received as income are listed with their value but not taxed here. An airdrop given for a service is income; one received for nothing generally is not.",
    );
    expect(note?.source).toBe("HMRC Cryptoassets Manual, CRYPTO21250");
    expect(note?.url).toBe("https://www.gov.uk/hmrc-internal-manuals/cryptoassets-manual/crypto21250");
  });
});

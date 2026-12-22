import { describe, expect, it } from "vitest";
import { uk2026 } from "../src/packs/uk-2026";

describe("UK 2026 rule ids", () => {
  it("has a uk-swap rule with the expected text and source", () => {
    const rule = uk2026.rules.find((r) => r.id === "uk-swap");
    expect(rule).toBeDefined();
    expect(rule?.text).toBe("Exchanging one token for another is a disposal.");
    expect(rule?.source).toBe("HMRC Cryptoassets Manual, CRYPTO22100");
  });

  it("gives every rule a non-empty, unique id", () => {
    const ids = uk2026.rules.map((r) => r.id);
    for (const id of ids) {
      expect(id.length, `empty id in ${JSON.stringify(ids)}`).toBeGreaterThan(0);
    }
    expect(new Set(ids).size).toBe(ids.length);
  });
});

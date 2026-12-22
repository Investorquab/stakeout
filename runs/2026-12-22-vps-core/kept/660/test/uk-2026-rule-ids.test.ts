import { describe, expect, it } from "vitest";
import { uk2026 } from "../src/packs/uk-2026";

describe("UK 2026 rule ids", () => {
  it("gives every rule a non-empty id", () => {
    for (const r of uk2026.rules) {
      expect(r.id.trim(), `rule text: ${r.text}`).not.toBe("");
    }
  });

  it("lists the matching rules same-day, thirty-day, pool in that order", () => {
    const ids = uk2026.rules.map((r) => r.id);
    const matching = ids.filter((id) => ["same-day", "thirty-day", "pool"].includes(id));
    expect(matching).toEqual(["same-day", "thirty-day", "pool"]);
  });

  it("gives the thirty-day rule its HMRC text and source", () => {
    const rule = uk2026.rules.find((r) => r.id === "thirty-day");
    expect(rule).toBeDefined();
    expect(rule?.text).toBe(
      "What is left is matched with tokens bought in the 30 days after the sale, earliest first. Those tokens never enter the pool.",
    );
    expect(rule?.source).toBe("HMRC Cryptoassets Manual, CRYPTO22200; example CRYPTO22253");
    expect(rule?.url).toBe("https://www.gov.uk/hmrc-internal-manuals/cryptoassets-manual/crypto22253");
  });
});

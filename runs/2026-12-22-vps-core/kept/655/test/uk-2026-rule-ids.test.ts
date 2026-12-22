import { describe, expect, it } from "vitest";
import { uk2026 } from "../src/packs/uk-2026";

describe("UK 2026 rule ids", () => {
  it("gives every rule a non-empty id", () => {
    for (const r of uk2026.rules) {
      expect(r.id.trim(), `rule text: ${r.text}`).not.toBe("");
    }
  });

  it("gives every rule a unique id", () => {
    const ids = uk2026.rules.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("finds the same-day rule under the id 'same-day', with its text and url", () => {
    const sameDay = uk2026.rules.filter((r) => r.id === "same-day");
    expect(sameDay).toHaveLength(1);
    const rule = sameDay[0];
    expect(rule?.text).toBe(
      "A sale is matched first with tokens of the same type bought on the same day. All of one day's buys count as one buy, and all of its sales as one sale.",
    );
    expect(rule?.url).toBe("https://www.gov.uk/hmrc-internal-manuals/cryptoassets-manual/crypto22252");
  });
});

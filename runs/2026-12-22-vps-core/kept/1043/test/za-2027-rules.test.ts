import { describe, expect, it } from "vitest";
import { za2027 } from "../src/packs/za-2027";

describe("South Africa 2027 pack: rule ids", () => {
  it("gives every rule a non-empty, unique id", () => {
    const ids = za2027.rules.map((r) => r.id);
    for (const id of ids) expect(id.trim(), `empty id in ${JSON.stringify(ids)}`).not.toBe("");
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("has the za-capital rule with its expected text and source", () => {
    const rule = za2027.rules.find((r) => r.id === "za-capital");
    expect(rule).toBeDefined();
    expect(rule?.text).toBe(
      "Held as an investment, the year's net capital gain less the R50,000 annual exclusion is 40% included in taxable income.",
    );
    expect(rule?.source).toBe(
      "SARS, Capital Gains Tax rates; Budget 2026: annual exclusion R50,000 from 1 Mar 2026",
    );
  });
});

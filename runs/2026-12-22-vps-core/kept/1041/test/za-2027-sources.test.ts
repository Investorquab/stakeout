import { describe, expect, it } from "vitest";
import { za2027 } from "../src/packs/za-2027";

describe("South Africa 2027: rule sources", () => {
  it("gives every rule a non-empty source", () => {
    for (const r of za2027.rules) expect(r.source.trim(), r.id).not.toBe("");
  });
  it("cites the draft guide and Budget FAQ for za-revenue", () => {
    const rule = za2027.rules.find((r) => r.id === "za-revenue");
    expect(rule?.source).toBe(
      "SARS Budget 2026 FAQ; Draft Guide to the Taxation of Crypto Assets (1 Jul 2026), 3.2.4",
    );
  });
});

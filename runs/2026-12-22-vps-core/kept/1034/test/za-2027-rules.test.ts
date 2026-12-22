import { describe, expect, it } from "vitest";
import { za2027 } from "../src/packs/za-2027";

describe("South Africa 2027: rule ids", () => {
  it("gives every rule a non-empty, unique id", () => {
    const ids = za2027.rules.map((r) => r.id);
    for (const id of ids) expect(id.trim(), `rule id "${id}"`).not.toBe("");
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("has a za-rate entry stating the average exchange rate, sourced to SARS", () => {
    const rate = za2027.rules.find((r) => r.id === "za-rate");
    expect(rate).toBeDefined();
    expect(rate?.text).toContain("SARS's average exchange rate");
    expect(rate?.text).toContain("the 12 months to November 2026 stand in for it");
    expect(rate?.source).toContain("SARS");
    expect(rate?.source).toContain("average exchange rates");
  });
});

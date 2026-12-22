import { describe, expect, it } from "vitest";
import { za2027 } from "../src/packs/za-2027";

describe("South Africa 2027: rule sources", () => {
  it("gives every rule a non-empty source citation", () => {
    for (const r of za2027.rules) {
      expect(typeof r.source, r.id).toBe("string");
      expect(r.source.trim(), r.id).not.toBe("");
    }
  });

  it("cites the Draft Guide and Eighth Schedule par 32(3A) for za-fifo", () => {
    const fifo = za2027.rules.find((r) => r.id === "za-fifo");
    expect(fifo).toBeDefined();
    expect(fifo?.source).toBe(
      "SARS Draft Guide to the Taxation of Crypto Assets (1 Jul 2026), example 5; Eighth Schedule par 32(3A)",
    );
  });
});

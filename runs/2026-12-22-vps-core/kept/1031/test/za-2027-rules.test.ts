import { describe, expect, it } from "vitest";
import { za2027 } from "../src/packs/za-2027";

describe("South Africa 2027: rule text", () => {
  it("gives every rule a non-empty text", () => {
    expect(za2027.rules.length).toBeGreaterThan(0);
    for (const r of za2027.rules) {
      expect(r.text.trim(), r.id).not.toBe("");
    }
  });

  it("states the za-fifo rule: first-in-first-out across wallets, weighted average excluded", () => {
    const fifo = za2027.rules.find((r) => r.id === "za-fifo");
    expect(fifo).toBeDefined();
    expect(fifo?.text).toMatch(/first in first out/i);
    expect(fifo?.text).toMatch(/across all your wallets/i);
    expect(fifo?.text).toMatch(/weighted average/i);
    expect(fifo?.text).toMatch(/not available/i);
  });
});

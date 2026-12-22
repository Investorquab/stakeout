import { describe, expect, it } from "vitest";
import { za2027 } from "../src/packs/za-2027";

describe("South Africa 2027: rule catalogue", () => {
  it("gives every rule a non-empty, unique id", () => {
    const ids = za2027.rules.map((r) => r.id);
    for (const id of ids) expect(id.trim(), "rule id").not.toBe("");
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("has a za-fifo rule with the FIFO and weighted-average text", () => {
    const fifo = za2027.rules.find((r) => r.id === "za-fifo");
    expect(fifo).toBeDefined();
    expect(fifo?.text).toMatch(/first in first out/);
    expect(fifo?.text).toMatch(/weighted average method is not available for crypto/);
  });
});

import { describe, expect, it } from "vitest";
import { za2027 } from "../src/packs/za-2027";

describe("South Africa 2027: rule ids", () => {
  it("has a za-swap rule stating the barter rule", () => {
    const swapRules = za2027.rules.filter((r) => r.id === "za-swap");
    expect(swapRules).toHaveLength(1);
    expect(swapRules[0]?.text).toBe(
      "Exchanging one crypto asset for another is a barter: a disposal at the market value of what you receive.",
    );
  });
  it("gives every rule a non-empty, unique id", () => {
    const ids = za2027.rules.map((r) => r.id);
    for (const id of ids) expect(id.trim(), `rule id "${id}"`).not.toBe("");
    expect(new Set(ids).size).toBe(ids.length);
  });
});

import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

const CIRCULAR =
  "NRS Information Circular 2026/21, Guidelines on the Taxation of Virtual Assets (31 Jul 2026)";

describe("Nigeria 2026 rule table", () => {
  it("gives every rule a non-empty, unique id", () => {
    const ids = ng2026.rules.map((r) => r.id);
    for (const id of ids) expect(id.length, `empty id in ${JSON.stringify(ids)}`).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("has an airdrop rule with the circular text and source", () => {
    const airdrop = ng2026.rules.find((r) => r.id === "airdrop");
    expect(airdrop).toBeDefined();
    expect(airdrop?.text).toBe("Airdrops are income when received, at their value then.");
    expect(airdrop?.source).toBe(`${CIRCULAR}, 9.6(4)`);
  });
});

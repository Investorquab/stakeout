import { describe, expect, it } from "vitest";
import { uk2026 } from "../src/packs/uk-2026";

describe("UK 2026 rule text", () => {
  it("states the swap rule as a disposal", () => {
    const swap = uk2026.rules.find((r) => r.id === "uk-swap");
    expect(swap?.text).toBe("Exchanging one token for another is a disposal.");
  });

  it("gives every rule a non-empty text", () => {
    for (const r of uk2026.rules) {
      expect(r.text.trim(), r.id).not.toBe("");
    }
  });
});

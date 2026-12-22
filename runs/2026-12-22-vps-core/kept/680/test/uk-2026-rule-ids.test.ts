import { describe, expect, it } from "vitest";
import { uk2026 } from "../src/packs/uk-2026";

describe("UK 2026 rule ids", () => {
  it("keeps the uk-losses entry with its text and url unchanged", () => {
    const losses = uk2026.rules.find((r) => r.id === "uk-losses");
    expect(losses).toBeDefined();
    expect(losses?.text).toBe(
      "Losses in the year reduce gains in full. Losses brought forward only bring gains down to the £3,000 allowance.",
    );
    expect(losses?.url).toBe("https://www.gov.uk/capital-gains-tax/losses");
  });

  it("gives every rule a non-empty, unique id", () => {
    const ids = uk2026.rules.map((r) => r.id);
    ids.forEach((id, i) => {
      expect(id.trim().length, `rule ${i} has an empty id`).toBeGreaterThan(0);
    });
    expect(new Set(ids).size).toBe(ids.length);
  });
});

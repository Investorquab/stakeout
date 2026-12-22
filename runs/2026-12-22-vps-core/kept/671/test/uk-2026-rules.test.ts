import { describe, expect, it } from "vitest";
import { uk2026 } from "../src/packs/uk-2026";

describe("UK 2026 to 2027 rule texts", () => {
  it("gives every rule a non-empty text", () => {
    expect(uk2026.rules.length).toBeGreaterThan(0);
    for (const rule of uk2026.rules) {
      expect(rule.text.trim(), `rule ${rule.id} has empty text`).not.toBe("");
    }
  });

  it("states the monthly HMRC rate conversion for the gbp-rate rule", () => {
    const rule = uk2026.rules.find((r) => r.id === "gbp-rate");
    expect(rule?.text).toBe(
      "Dollar values are converted to pounds at HMRC's published monthly rate for the month of the trade.",
    );
  });
});

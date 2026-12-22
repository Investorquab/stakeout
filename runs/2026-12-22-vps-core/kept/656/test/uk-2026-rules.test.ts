import { describe, expect, it } from "vitest";
import { uk2026 } from "../src/packs/uk-2026";

describe("UK 2026 rule text", () => {
  it("gives every rule a non-empty text, source and url", () => {
    expect(uk2026.rules.length).toBeGreaterThan(0);
    for (const r of uk2026.rules) {
      expect(r.text.trim(), `${r.id} text`).not.toBe("");
      expect(r.source.trim(), `${r.id} source`).not.toBe("");
      expect(r.url.trim(), `${r.id} url`).not.toBe("");
    }
  });

  it("describes the same-day matching behaviour in the same-day rule", () => {
    const sameDay = uk2026.rules.find((r) => r.id === "same-day");
    expect(sameDay).toBeDefined();
    expect(sameDay?.text).toMatch(/same type bought on the same day/);
  });
});

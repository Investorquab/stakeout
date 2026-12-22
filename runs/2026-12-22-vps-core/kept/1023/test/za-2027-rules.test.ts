import { describe, expect, it } from "vitest";
import { za2027 } from "../src/packs/za-2027";

describe("South Africa 2027: published rules", () => {
  it("lists the rules in order, each with text, source and url", () => {
    expect(za2027.rules.map((r) => r.id)).toEqual([
      "za-swap",
      "za-fifo",
      "za-rate",
      "za-revenue",
      "za-capital",
      "za-brackets",
      "za-losses",
    ]);
    for (const r of za2027.rules) {
      expect(r.text.trim(), `${r.id} text`).not.toBe("");
      expect(r.source.trim(), `${r.id} source`).not.toBe("");
      expect(r.url?.trim(), `${r.id} url`).toBeTruthy();
    }
  });
});

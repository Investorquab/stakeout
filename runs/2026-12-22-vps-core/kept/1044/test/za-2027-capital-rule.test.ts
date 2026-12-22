import { describe, expect, it } from "vitest";
import { za2027 } from "../src/packs/za-2027";

describe("South Africa 2027: capital gains rule text", () => {
  it("states the 40% inclusion rate and the R50,000 annual exclusion", () => {
    const rule = za2027.rules.find((r) => r.id === "za-capital");
    expect(rule, "za-capital rule exists").toBeDefined();
    const text = rule?.text ?? "";
    expect(text.trim().length, "za-capital text is non-empty").toBeGreaterThan(0);
    expect(text).toMatch(/40%/);
    expect(text).toMatch(/R50,000/);
  });
});

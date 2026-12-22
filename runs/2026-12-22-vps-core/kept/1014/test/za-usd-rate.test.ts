import { describe, expect, it } from "vitest";
import { ZA_USD_RATE } from "../src/packs/za-2027";

const SARS_BASE = "https://www.sars.gov.za";

describe("South Africa 2027: USD rate provenance", () => {
  it("labels the rate with a non-empty description", () => {
    expect(typeof ZA_USD_RATE.label).toBe("string");
    expect(ZA_USD_RATE.label.trim().length).toBeGreaterThan(0);
  });

  it("cites a non-empty SARS PDF as the source of the rate", () => {
    expect(typeof ZA_USD_RATE.source).toBe("string");
    expect(ZA_USD_RATE.source.length).toBeGreaterThan(0);
    expect(ZA_USD_RATE.source.startsWith(`${SARS_BASE}/`)).toBe(true);
    expect(ZA_USD_RATE.source.endsWith(".pdf")).toBe(true);
  });
});

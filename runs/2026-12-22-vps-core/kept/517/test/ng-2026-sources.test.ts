import { describe, expect, it } from "vitest";
import { ng2026 } from "../src/packs/ng-2026";

const CIRCULAR =
  "NRS Information Circular 2026/21, Guidelines on the Taxation of Virtual Assets (31 Jul 2026)";

describe("ng-2026 pack sources", () => {
  it("lists the non-empty source set", () => {
    expect(ng2026.sources.length).toBe(5);
  });

  it("includes the circular and the named statute, rate and adviser references", () => {
    expect(ng2026.sources).toContain(CIRCULAR);
    expect(ng2026.sources).toContain("Nigeria Tax Act 2025");
    expect(ng2026.sources).toContain("CBN NFEM official rate, cbn.gov.ng Exchange Rates");
    expect(ng2026.sources).toContain("PwC Nigeria, Taxing the intangible (Aug 2026)");
    expect(ng2026.sources).toContain("KPMG Nigeria, Taxing the Digital Frontier (Oct 2026)");
  });
});

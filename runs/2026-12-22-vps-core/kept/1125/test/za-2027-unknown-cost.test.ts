import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { computeZa2027 } from "../src/packs/za-2027";
import { BONK, leg, MAIN, opening, swap, USDC } from "./build";

const TOK = "TokenMint1111111111111111111111111111111111";
const wallets = [{ address: MAIN, label: "Main", proof: "signed" as const }];

describe("South Africa 2027: unknown-cost sales are counted", () => {
  it("counts only the disposal whose cost is unknown", () => {
    const reading = readLedger({
      wallets,
      opening: [
        // TOK was held with a known cost of $500.
        opening(MAIN, TOK, "1000", "500"),
        // USDC was held with no recorded cost, so a sale of it has unknown cost.
        opening(MAIN, USDC, "200", null),
      ],
      events: [
        swap(MAIN, "2026-05-01T10:00:00Z", leg(TOK, "1000", "800"), leg(BONK, "800", "800")),
        swap(MAIN, "2026-06-01T10:00:00Z", leg(USDC, "200", "200"), leg(BONK, "200", "200")),
      ],
    });

    const report = computeZa2027(reading);

    expect(report.rows).toHaveLength(2);
    expect(report.counts.sales).toBe(2);
    expect(report.counts.unknownCost).toBe(1);
    expect(report.counts.partialCost).toBe(0);

    const unknownRows = report.rows.filter((r) => r.disposal.costStatus === "unknown");
    expect(unknownRows).toHaveLength(1);
    expect(unknownRows[0]?.disposal.mint).toBe(USDC);

    const knownRow = report.rows.find((r) => r.disposal.mint === TOK);
    expect(knownRow?.disposal.costStatus).toBe("known");
  });
});

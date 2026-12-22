import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { computeZa2027 } from "../src/packs/za-2027";
import { leg, MAIN, opening, swap, USDC } from "./build";

const TOK = "TokenMint1111111111111111111111111111111111";
const wallets = [{ address: MAIN, label: "Main", proof: "signed" as const }];
const nil = { kind: "nil" as const, evidence: "pool had no trades for 30 days" };

describe("South Africa 2027: disposal rules", () => {
  it("lists no nil rule for a disposal with a real price", () => {
    // Buys 1,000 TOK for $1,000, then sells them for $1,100 (a priced trade).
    const r = readLedger({
      wallets,
      opening: [opening(MAIN, USDC, "1000", "1000")],
      events: [
        swap(MAIN, "2026-04-01T10:00:00Z", leg(USDC, "1000", "1000"), leg(TOK, "1000", "1000")),
        swap(MAIN, "2026-06-01T10:00:00Z", leg(TOK, "1000", "1100"), leg(USDC, "1100", "1100")),
      ],
    });
    const report = computeZa2027(r);
    const priced = report.rows.find((row) => row.disposal.price.kind !== "nil");
    expect(priced).toBeDefined();
    expect(priced?.rules).toEqual(["za-swap", "za-fifo", "za-rate"]);
    expect(priced?.rules).not.toContain("nil");
  });

  it("adds the nil rule for a disposal priced at nil", () => {
    // Sells 1,000 TOK held from the opening balance for nothing priced: neither leg has a market,
    // so the proceeds stay nil (9.6(6)).
    const r = readLedger({
      wallets,
      opening: [opening(MAIN, TOK, "1000", "1000")],
      events: [swap(MAIN, "2026-06-01T10:00:00Z", leg(TOK, "1000", "0", nil), leg(USDC, "1000", "0", nil))],
    });
    const report = computeZa2027(r);
    const nilRow = report.rows.find((row) => row.disposal.price.kind === "nil");
    expect(nilRow).toBeDefined();
    expect(nilRow?.rules).toContain("nil");
    expect(nilRow?.rules).toEqual(["za-swap", "za-fifo", "za-rate", "nil"]);
  });
});

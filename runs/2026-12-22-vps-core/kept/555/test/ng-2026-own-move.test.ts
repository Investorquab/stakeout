import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";
import { readLedger } from "../src/ledger";
import { computeNg2026 } from "../src/packs/ng-2026";
import type { GroupWallet } from "../src/types";
import { BONK, BOT, DEAD, leg, MAIN, move, opening, swap, USDC } from "./build";

// Rates are made up for tests. 6 Mar 2026 is in the table, so both sales are priced.
const nfem = parseRateCsv(["date,rate", "2026-03-06,1500"].join("\n"), {
  id: "cbn-nfem-usdngn",
  pair: "NGN per USD",
  source: "CBN NFEM",
  retrieved: "2026-12-13",
});

const group: GroupWallet[] = [
  { address: MAIN, label: "Main", proof: "signed" },
  { address: BOT, label: "Bot", proof: "signed" },
];

describe("Nigeria 2026 own-move tag", () => {
  // BONK is bought in MAIN, moved to BOT, and sold from BOT: its cost came from another wallet.
  // DEAD is bought and sold in MAIN only: its cost came from the same wallet.
  const events = [
    ...move(MAIN, BOT, "2026-03-06T09:05:00Z", leg(BONK, "1000", "100")),
    swap(BOT, "2026-03-06T12:00:00Z", leg(BONK, "1000", "150"), leg(USDC, "150", "150")),
    swap(MAIN, "2026-03-06T13:00:00Z", leg(DEAD, "10", "60"), leg(USDC, "60", "60")),
  ];
  const open = [
    opening(MAIN, BONK, "1000", "100"),
    opening(MAIN, DEAD, "10", "100"),
  ];

  it("tags a sale whose cost came from another of your wallets with own-move", () => {
    const r = readLedger({ wallets: group, events, opening: open });
    const ng = computeNg2026(r, nfem);
    const bonk = ng.rows.find((x) => x.disposal.mint === BONK);
    expect(bonk?.disposal.costFromOtherWallet).toBe(true);
    expect(bonk?.rules).toContain("own-move");
    expect(bonk?.rules).toEqual(["swap", "fifo-usd", "cbn-rate", "own-move"]);
  });

  it("does not tag a sale whose cost came from the same wallet", () => {
    const r = readLedger({ wallets: group, events, opening: open });
    const ng = computeNg2026(r, nfem);
    const dead = ng.rows.find((x) => x.disposal.mint === DEAD);
    expect(dead?.disposal.costFromOtherWallet).toBe(false);
    expect(dead?.rules).not.toContain("own-move");
    expect(dead?.rules).toEqual(["swap", "fifo-usd", "cbn-rate"]);
  });
});

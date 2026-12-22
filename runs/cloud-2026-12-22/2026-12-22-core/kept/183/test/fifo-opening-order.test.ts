import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import type { GroupWallet } from "../src/types";
import { BONK, leg, MAIN, opening, swap, t, USDC } from "./build";

const wallets: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];

describe("opening lots are consumed oldest-first, whatever the input order", () => {
  it("takes the slice from the older opening lot even when the newer one is listed first", () => {
    const older = t("2026-01-10T00:00:00Z");
    const newer = t("2026-02-10T00:00:00Z");
    // Older lot: 10 BONK for $100 ($10 each). Newer lot: 10 BONK for $300 ($30 each).
    // The newer lot is listed first in the input.
    const r = readLedger({
      wallets,
      opening: [
        { ...opening(MAIN, BONK, "10", "300"), acquiredAt: newer },
        { ...opening(MAIN, BONK, "10", "100"), acquiredAt: older },
      ],
      events: [swap(MAIN, "2026-04-01T10:00:00Z", leg(BONK, "4", "120"), leg(USDC, "120", "120"))],
    });

    const sale = r.disposals.find((d) => d.mint === BONK);
    // Sold 4 from the older lot at $10 each: cost $40, not the newer lot's $120.
    expect(sale?.costUsd.toString()).toBe("40");
    expect(sale?.gainUsd?.toString()).toBe("80");
    expect(sale?.slices).toHaveLength(1);
    expect(sale?.slices[0]?.acquiredAt).toBe(older);
    expect(sale?.slices[0]?.qty.toString()).toBe("4");

    // The older lot keeps 6 at $60; the newer lot is untouched at 10 for $300.
    const left = r.lotsLeft.filter((l) => l.mint === BONK);
    expect(left).toHaveLength(2);
    const leftOlder = left.find((l) => l.acquiredAt === older);
    const leftNewer = left.find((l) => l.acquiredAt === newer);
    expect(leftOlder?.qty.toString()).toBe("6");
    expect(leftOlder?.costUsd?.toString()).toBe("60");
    expect(leftNewer?.qty.toString()).toBe("10");
    expect(leftNewer?.costUsd?.toString()).toBe("300");
  });
});

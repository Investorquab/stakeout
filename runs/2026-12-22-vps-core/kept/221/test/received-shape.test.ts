import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import type { GroupWallet, TransferEvent } from "../src/types";
import { BONK, MAIN, leg, STRANGER, t } from "./build";

describe("coins received from outside the group", () => {
  it("records the exact shape of an inbound transfer from a non-group wallet", () => {
    const wallets: GroupWallet[] = [{ address: MAIN, label: MAIN, proof: "signed" }];
    const inbound: TransferEvent = {
      kind: "transfer",
      id: "x:in",
      sig: "x",
      wallet: MAIN,
      time: t("2026-01-05T00:00:00Z"),
      direction: "in",
      counterparty: STRANGER,
      leg: leg(BONK, "5", "5"),
    };

    const reading = readLedger({ wallets, events: [inbound] });

    expect(reading.received).toHaveLength(1);
    const r = reading.received[0];
    if (!r) throw new Error("no received row");
    expect({
      eventId: r.eventId,
      wallet: r.wallet,
      time: r.time,
      sig: r.sig,
      counterparty: r.counterparty,
      mint: r.mint,
      symbol: r.symbol,
      qty: r.qty.toString(),
      valueUsd: r.valueUsd?.toString(),
    }).toEqual({
      eventId: "x:in",
      wallet: MAIN,
      time: t("2026-01-05T00:00:00Z"),
      sig: "x",
      counterparty: STRANGER,
      mint: BONK,
      symbol: "BONK",
      qty: "5",
      valueUsd: "5",
    });
  });
});

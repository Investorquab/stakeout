import { describe, expect, it } from "vitest";
import { solTransfers } from "../src/rpc";
import { fixture } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";

describe("solTransfers meta handling", () => {
  it("returns nothing for a failed transaction even when it holds a system transfer to or from the wallet", () => {
    const ok = fixture("sol-transfer-tx.json") as never;
    expect(solTransfers(MAIN, ok)).toHaveLength(1);

    const failed = structuredClone(fixture("sol-transfer-tx.json")) as {
      meta: { err: unknown };
    };
    failed.meta.err = { InstructionError: [0, { Custom: 1 }] };
    expect(solTransfers(MAIN, failed as never)).toEqual([]);
  });

  it("returns nothing rather than throwing when the transaction has no meta", () => {
    const noMeta = structuredClone(fixture("sol-transfer-tx.json")) as { meta: unknown };
    noMeta.meta = null;
    expect(() => solTransfers(MAIN, noMeta as never)).not.toThrow();
    expect(solTransfers(MAIN, noMeta as never)).toEqual([]);
  });
});

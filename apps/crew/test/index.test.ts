import { VERSION } from "@stakeout/core";
import { describe, expect, it } from "vitest";
import { banner } from "../src/index.js";

describe("banner", () => {
  it("prints the name and core version", () => {
    expect(banner()).toBe(`stakeout ${VERSION}`);
  });
});

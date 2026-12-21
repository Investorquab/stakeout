import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { openLedger } from "@stakeout/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { writeReport } from "../src/report.js";
import { scriptedOpening } from "../src/scripted.js";

const temps: string[] = [];

const mutant = (id: string, status: string, replacement: string) => ({
  id,
  mutatorName: "StringLiteral",
  replacement,
  status,
  location: { start: { line: 1, column: 11 }, end: { line: 1, column: 14 } },
});

/** A night with one kept, one refused and one harmless mutant, and one crash. */
function nightDir(target = "/t", reason = "<script>why"): string {
  const root = mkdtempSync(path.join(tmpdir(), "stakeout-report-"));
  temps.push(root);
  const dir = path.join(root, "n1");
  mkdirSync(path.join(dir, "kept/2/test"), { recursive: true });
  writeFileSync(path.join(dir, "kept/2/test/a.test.js"), "// <script>test</script>\n");
  const mutation = {
    schemaVersion: "1",
    thresholds: { high: 80, low: 60 },
    files: {
      "src/a.js": {
        language: "javascript",
        source: "const a = 'x'; // <script>alert(1)</script>\n",
        mutants: [
          mutant("1", "Killed", '""'),
          mutant("2", "Survived", '"<script>"'),
          mutant("3", "Survived", '"y"'),
          mutant("4", "Survived", '"z"'),
        ],
      },
    },
  };
  writeFileSync(path.join(dir, "mutation.json"), JSON.stringify(mutation));
  const ledger = openLedger(dir);
  ledger.record({ type: "night_started", target, configHash: "h", survivorsTotal: 3 });
  ledger.record({ type: "mutant_started", mutantId: "2" });
  ledger.resume();
  const judged = { type: "mutant_judged", attempts: 1, durationMs: 1 } as const;
  ledger.record({ ...judged, mutantId: "2", verdict: "kept", testFile: "test/a.test.js", costUsd: 0.25 });
  ledger.record({ ...judged, mutantId: "3", verdict: "refused", reason, costUsd: 0.5 });
  ledger.record({
    type: "mutant_skipped",
    mutantId: "4",
    reason: "triage: harmless: same behaviour",
    harmless: true,
    costUsd: 0.125,
  });
  ledger.record({ type: "night_finished" });
  return dir;
}

afterEach(() => {
  vi.unstubAllEnvs();
  for (const dir of temps.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("the morning report", () => {
  it("takes its numbers from the ledger and escapes the code", async () => {
    const dir = nightDir();
    const report = await writeReport(dir, { model: scriptedOpening(), env: {} });
    const { totals } = openLedger(dir).state;

    expect(report.caught).toHaveLength(totals.kept);
    expect(report.atLarge).toHaveLength(totals.refused);
    expect(report.harmless.length + report.skipped.length).toBe(totals.skipped);
    expect(report).toMatchObject({ costUsd: 0.875, scoreBefore: 25, scoreAfter: 50, crashes: 1, resumes: 1 });

    const html = readFileSync(path.join(dir, "report.html"), "utf8");
    expect(html).not.toContain("<script");
    expect(html).toContain("&lt;script&gt;alert(1)");
    expect(html).toContain("25% → 50%");
    expect(html).toContain("picked up at mutant 2");
    expect(html).toContain("scripted opening (no model)");
    expect(html).not.toContain("crew's model");
    expect(html).toContain("font-variant-ligatures:none");
    expect(html).toContain("<details><summary><h2>Skipped (0)</h2></summary>");
    expect(html.indexOf("Harmless (1)")).toBeLessThan(html.indexOf("Skipped (0)"));
    const markdown = readFileSync(path.join(dir, "report.md"), "utf8");
    expect(markdown).toContain("## CAUGHT (1)");
    expect(markdown).toContain("&lt;script>why");
  });

  it("leaves the opening out when the model fails", async () => {
    const dir = nightDir();
    const model = { ...scriptedOpening(), generate: () => Promise.reject(new Error("down")) };
    await writeReport(dir, { model, env: {} });
    for (const file of ["report.html", "report.md"]) {
      const text = readFileSync(path.join(dir, file), "utf8");
      expect(text).not.toContain("crew's model");
      expect(text).not.toContain("scripted opening");
    }
  });

  it("credits the model only when a real one wrote the opening", async () => {
    const dir = nightDir();
    // The same replies from a plain provider, as a real one is.
    const { id, supports, generate } = scriptedOpening();
    await writeReport(dir, { model: { id, supports, generate }, env: {} });
    for (const file of ["report.html", "report.md"]) {
      expect(readFileSync(path.join(dir, file), "utf8")).toContain("written by the crew's model");
    }
  });

  it.each([
    [undefined, "my-project"],
    ["git@github.com:owner/repo.git", "my-project"],
    ["https://user:secret@github.com/owner/repo.git", "https://github.com/owner/repo.git"],
  ])("names the target without local paths, with origin %s", async (origin, shown) => {
    // Keep the machine's git config, URL rewrites included, out of `git remote get-url`.
    vi.stubEnv("GIT_CONFIG_COUNT", "0");
    vi.stubEnv("GIT_CONFIG_NOSYSTEM", "1");
    vi.stubEnv("GIT_CONFIG_GLOBAL", "/dev/null");
    const root = mkdtempSync(path.join(tmpdir(), "stakeout-target-"));
    temps.push(root);
    const target = path.join(root, "my-project");
    mkdirSync(target);
    if (origin !== undefined) {
      spawnSync("git", ["init", "-q", target]);
      spawnSync("git", ["-C", target, "remote", "add", "origin", origin]);
    }
    const dir = nightDir(target, `failed in ${target}/src/a.js and ${tmpdir()}/x`);
    await writeReport(dir, { env: {} });

    const html = readFileSync(path.join(dir, "report.html"), "utf8");
    expect(html).toContain(`<footer>${shown}</footer>`);
    for (const file of ["report.html", "report.md"]) {
      const text = readFileSync(path.join(dir, file), "utf8");
      expect(text).not.toContain(tmpdir());
      expect(text).not.toContain("secret");
      expect(text).toContain("my-project/src/a.js");
    }
  });

  it("posts five lines to the Discord webhook and never logs its URL", async () => {
    const posted: { content: string }[] = [];
    let status = 204;
    const server = createServer((request, response) => {
      let body = "";
      request.on("data", (chunk) => {
        body += chunk;
      });
      request.on("end", () => {
        posted.push(JSON.parse(body));
        response.writeHead(status).end();
      });
    });
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
    const webhook = `http://127.0.0.1:${(server.address() as AddressInfo).port}/secret-token`;
    const lines: string[] = [];
    const log = (line: string) => lines.push(line);
    const env = { DISCORD_WEBHOOK_URL: webhook, STAKEOUT_REPORT_URL: "https://example.test/r" };
    try {
      const dir = nightDir();
      await writeReport(dir, { env, log });
      status = 500;
      await writeReport(dir, { env, log });
      await writeReport(dir, { env: { DISCORD_WEBHOOK_URL: "secret-token" }, log });
    } finally {
      server.close();
    }

    expect(posted[0]?.content.split("\n")).toEqual([
      "Night n1: score 25% → 50% (projected)",
      "Kept 1 · at large 1 · harmless 1",
      "Cost $0.8750",
      "Crashes survived: 1",
      "Report: https://example.test/r",
    ]);
    expect(lines).toContain("discord: report posted");
    expect(lines).toContain("discord: post failed (HTTP 500)");
    expect(lines).toContain("discord: post failed (no response)");
    expect(lines.join("\n")).not.toContain("secret-token");
  });
});

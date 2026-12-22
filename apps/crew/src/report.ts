import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import {
  AgentWorkflowRunner,
  agentStep,
  defineWorkflow,
  inputStep,
  type ModelProvider,
  OmegaRuntime,
  outputStep,
  ProviderRegistry,
  ToolRegistry,
  tool,
  toolStep,
  workflowEdge,
} from "@future-agi/omega-core";
import {
  LEDGER_FILE,
  type LedgerEvent,
  type MutantJudged,
  type MutantSkipped,
  mutantDiff,
  openLedger,
  readReport,
  summary,
  survivors,
} from "@stakeout/core";
import { fileName } from "./pipeline.js";

/**
 * The morning report of one night. Every number comes from the ledger and `mutation.json`;
 * a model only ever writes the two-line opening.
 */

export interface MutantCard {
  id: string;
  file: string;
  line: number;
  mutator: string;
  /** The real code line and what the mutant put there. */
  code: string;
  replacement: string;
  diff: string;
  reason: string;
  testFile?: string;
  test?: string;
}

export interface TimelineEntry {
  kind: "start" | "crash" | "resume" | "stop" | "finish";
  at: string;
  label: string;
  /** For a crash: when the lost process last wrote to the ledger. */
  lastSeen?: string;
}

/** What the Gatekeeper did with the night's kept tests, written by `stakeout gate`. */
export const GATE_FILE = "gate.json";

export interface GateMutant {
  id: string;
  file: string;
  line: number;
  mutator: string;
}

export interface SonarCondition {
  metricKey: string;
  comparator?: string;
  errorThreshold?: string;
  actualValue?: string;
}

export interface GateSonar {
  /** `NONE`: no result in time. */
  status: "OK" | "ERROR" | "NONE";
  /** The failing conditions of an `ERROR`. */
  conditions?: SonarCondition[];
  detail?: string;
}

export interface GateRecord {
  night: string;
  branch: string;
  /** Absent when nothing was committed. */
  commit?: string;
  prUrl?: string;
  added: { path: string; mutants: GateMutant[] }[];
  dropped: { mutantId: string; path: string; reason: string }[];
  dryRun: boolean;
  /** Why nothing was committed. */
  stopped?: string;
  /** Absent when the SonarQube gate was not checked. */
  sonar?: GateSonar;
}

export interface NightReport {
  /** Absent until the Gatekeeper has run. */
  gate?: GateRecord;
  night: string;
  target: string;
  /** Mutants the tests catch, before the night. */
  killed: number;
  total: number;
  scoreBefore: number;
  scoreAfter: number;
  survivorsTotal: number;
  caught: MutantCard[];
  atLarge: MutantCard[];
  harmless: MutantCard[];
  skipped: MutantCard[];
  timeline: TimelineEntry[];
  costUsd: number;
  crashes: number;
  resumes: number;
}

/** The timeline of a ledger, and how often a process took over from another one. */
function history(events: LedgerEvent[]) {
  const timeline: TimelineEntry[] = [];
  let crashes = 0;
  let resumes = 0;
  // Whether the last process said goodbye: it stopped on purpose or the night was over.
  let clean = true;
  let finished = false;
  events.forEach((event, index) => {
    switch (event.type) {
      case "night_started":
        timeline.push({ kind: "start", at: event.at, label: "started" });
        clean = false;
        break;
      case "process_resumed": {
        resumes++;
        const next = events.slice(index + 1).find((later) => later.type === "mutant_started");
        const mutant = event.inFlight ?? (next?.type === "mutant_started" ? next.mutantId : undefined);
        const where = mutant === undefined ? "picked up" : `picked up at mutant ${mutant}`;
        if (!clean) {
          crashes++;
          const lastSeen = events[index - 1]?.at;
          timeline.push({ kind: "crash", at: event.at, label: where, lastSeen });
        } else if (!finished) {
          timeline.push({ kind: "resume", at: event.at, label: where });
        }
        clean = finished;
        break;
      }
      case "night_stopped":
        timeline.push({ kind: "stop", at: event.at, label: `stopped (${event.reason}): ${event.detail}` });
        clean = true;
        break;
      case "night_finished":
        timeline.push({ kind: "finish", at: event.at, label: "finished" });
        clean = true;
        finished = true;
        break;
      default:
        clean = false;
    }
  });
  return { timeline, crashes, resumes };
}

function readText(file: string): string | undefined {
  try {
    return readFileSync(file, "utf8");
  } catch {
    return undefined;
  }
}

/** The first `url` of the `origin` remote in the target's `.git/config`, read without running git. */
function originUrl(target: string): string | undefined {
  const file = path.join(target, ".git", "config");
  let text: string | undefined;
  try {
    // Only a regular file: reading a pipe would hang.
    text = statSync(file).isFile() ? readText(file) : undefined;
  } catch {
    return undefined;
  }
  let inOrigin = false;
  for (const line of (text ?? "").split("\n")) {
    const entry = line.trim();
    if (entry.startsWith("[")) {
      inOrigin = entry === '[remote "origin"]';
      continue;
    }
    const equals = entry.indexOf("=");
    if (inOrigin && equals !== -1 && entry.slice(0, equals).trim().toLowerCase() === "url") {
      return entry.slice(equals + 1).trim();
    }
  }
  return undefined;
}

/** How the report names the target: its https GitHub remote, else its folder name. */
function targetName(target: string): string {
  if (target === "") {
    return "";
  }
  const origin = originUrl(target);
  if (origin !== undefined) {
    try {
      const url = new URL(origin);
      if (url.protocol === "https:" && url.hostname === "github.com") {
        // Without any user or token the remote may carry.
        return `${url.origin}${url.pathname}`;
      }
    } catch {
      // Not a URL, such as git@github.com:owner/repo.
    }
  }
  return path.basename(target);
}

/** Takes the local folders out of text such as a test run's error. */
function withoutLocalPaths(text: string, target: string, nightDir: string): string {
  const folders: [string, string][] = [
    [path.resolve(nightDir), "<night>"],
    [target, path.basename(target)],
    [tmpdir(), "<tmp>"],
    [homedir(), "~"],
  ];
  return folders.reduce(
    (result, [folder, name]) => (path.dirname(folder) === folder ? result : result.replaceAll(folder, name)),
    text,
  );
}

/** The night's `gate.json`, or undefined when there is none to read. */
function readGate(nightDir: string, warn: (message: string) => void): GateRecord | undefined {
  const text = readText(path.join(nightDir, GATE_FILE));
  if (text === undefined) {
    return undefined;
  }
  try {
    const gate = JSON.parse(text) as GateRecord;
    if (typeof gate.branch === "string" && Array.isArray(gate.added) && Array.isArray(gate.dropped)) {
      return gate;
    }
  } catch {
    // Reported below.
  }
  warn(`${GATE_FILE} is not a gate record`);
  return undefined;
}

/** The report's "PR" line, after the pull request's address if it has one. */
function gateText(gate: GateRecord): string {
  const state = gate.stopped ?? (gate.dryRun ? "not opened (dry run)" : "not opened");
  const files = gate.added.length;
  return [
    ...(gate.prUrl === undefined ? [state, `branch ${gate.branch}`] : []),
    `${files} test${files === 1 ? "" : "s"} added, ${gate.dropped.length} dropped`,
    ...(gate.sonar === undefined ? [] : [`SonarQube: ${gate.sonar.status}`]),
  ].join(" · ");
}

/** Reads a night folder into the report's facts. */
export function collectReport(nightDir: string, warn: (message: string) => void = () => {}): NightReport {
  const mutationFile = path.join(nightDir, "mutation.json");
  if (!existsSync(path.join(nightDir, LEDGER_FILE)) || !existsSync(mutationFile)) {
    throw new Error(`No night to report in ${nightDir}: it needs ${LEDGER_FILE} and mutation.json`);
  }
  const { events } = openLedger(nightDir, { warn }).state;
  const report = readReport(JSON.parse(readFileSync(mutationFile, "utf8")));
  const { counts } = summary(report);
  const killed = counts.Killed + counts.Timeout;
  const total = killed + counts.Survived + counts.NoCoverage;

  const all = survivors(report);
  const outcomes = new Map<string, MutantJudged | MutantSkipped>();
  for (const event of events) {
    if (event.type === "mutant_judged" || event.type === "mutant_skipped") {
      outcomes.set(event.mutantId, event);
    }
  }
  const started = events.find((event) => event.type === "night_started");
  const target = started?.target ?? "";
  const caught: MutantCard[] = [];
  const atLarge: MutantCard[] = [];
  const harmless: MutantCard[] = [];
  const skipped: MutantCard[] = [];
  for (const [id, event] of outcomes) {
    const survivor = all.find((candidate) => candidate.id === id);
    if (survivor === undefined) {
      warn(`mutant ${id} is in the ledger but not in mutation.json`);
      continue;
    }
    const source = report.files[survivor.file]?.source ?? "";
    const { line } = survivor.location.start;
    const card: MutantCard = {
      id,
      file: survivor.file,
      line,
      mutator: survivor.mutator,
      code: (source.split("\n")[line - 1] ?? "").trim(),
      replacement: survivor.replacement,
      diff: mutantDiff(survivor.file, source, survivor),
      reason: withoutLocalPaths((event.reason ?? "").replace(/^triage: (harmless: )?/, ""), target, nightDir),
    };
    if (event.type === "mutant_skipped") {
      (event.harmless ? harmless : skipped).push(card);
    } else if (event.verdict === "kept") {
      card.testFile = event.testFile;
      if (event.testFile !== undefined) {
        card.test = readText(path.join(nightDir, "kept", fileName(id), event.testFile));
      }
      caught.push(card);
    } else {
      atLarge.push(card);
    }
  }

  const percent = (n: number) => (total === 0 ? 0 : Math.round((n / total) * 1000) / 10);
  const gate = readGate(nightDir, warn);
  return {
    ...(gate === undefined ? {} : { gate }),
    night: path.basename(nightDir),
    target: targetName(target),
    killed,
    total,
    scoreBefore: percent(killed),
    scoreAfter: percent(killed + caught.length),
    survivorsTotal: all.length,
    caught,
    atLarge,
    harmless,
    skipped,
    ...history(events),
    costUsd: events.reduce((sum, event) => sum + ("costUsd" in event ? (event.costUsd ?? 0) : 0), 0),
  };
}

const money = (usd: number) => `$${usd.toFixed(4)}`;
const time = (at: string) => `${at.slice(0, 19).replace("T", " ")}Z`;

/** Joins lines with one space, dropping the whitespace around each line break. */
export function oneLine(text: string): string {
  const parts = text.split("\n");
  const last = parts.length - 1;
  return parts
    .map((part, i) => {
      const start = i === 0 ? part : part.trimStart();
      return i === last ? start : start.trimEnd();
    })
    .filter((part, i) => part !== "" || i === 0 || i === last)
    .join(" ");
}

/** The report's two-line opening and who wrote it. */
export interface Opening {
  text: string;
  scripted: boolean;
}

const openingLabel = (opening: Opening) =>
  opening.scripted ? "scripted opening (no model)" : "written by the crew's model";

function timelineText(entry: TimelineEntry): string {
  if (entry.kind !== "crash") {
    return `${time(entry.at)} ${entry.label}`;
  }
  const seen = entry.lastSeen === undefined ? "" : ` (last seen ${time(entry.lastSeen)})`;
  return `${time(entry.at)} crashed${seen}, ${entry.label}`;
}

/** Text that cannot turn into markup in a Markdown viewer. */
const md = (text: string) => oneLine(text).replace(/&/g, "&amp;").replace(/</g, "&lt;");

function fenced(text: string, language: string): string {
  const longest = Math.max(2, ...(text.match(/`+/g) ?? []).map((run) => run.length));
  const fence = "`".repeat(longest + 1);
  return `${fence}${language}\n${text.replace(/\n$/, "")}\n${fence}`;
}

export function renderMarkdown(report: NightReport, opening?: Opening): string {
  const name = (card: MutantCard) => md(`${card.file}:${card.line} ${card.mutator}`);
  const list = (cards: MutantCard[]) =>
    cards.length === 0 ? ["None."] : cards.map((card) => `- ${name(card)}: ${md(card.reason)}`);
  return [
    `# Night ${md(report.night)}`,
    "",
    ...(opening === undefined
      ? []
      : [...opening.text.split("\n").map((line) => `> ${md(line)}`), `> (${openingLabel(opening)})`, ""]),
    `Score: ${report.scoreBefore}% → ${report.scoreAfter}% (projected: ${report.killed} killed + ${report.caught.length} kept of ${report.total})`,
    ...(report.gate === undefined
      ? []
      : [`PR: ${md([report.gate.prUrl, gateText(report.gate)].filter(Boolean).join(" · "))}`]),
    `Cost: ${money(report.costUsd)}. Crashes: ${report.crashes}. Resumes: ${report.resumes}.`,
    "",
    "## Timeline",
    "",
    ...report.timeline.map((entry) => `- ${md(timelineText(entry))}`),
    "",
    `## CAUGHT (${report.caught.length})`,
    "",
    ...(report.caught.length === 0 ? ["None.", ""] : []),
    ...report.caught.flatMap((card) => [
      `### ${name(card)}`,
      "",
      `Test: ${md(card.testFile ?? "unknown")}`,
      "",
      fenced(card.diff, "diff"),
      "",
      ...(card.test === undefined ? [] : [fenced(card.test, "js"), ""]),
    ]),
    `## AT LARGE (${report.atLarge.length})`,
    "",
    ...list(report.atLarge),
    "",
    `## HARMLESS (${report.harmless.length})`,
    "",
    ...list(report.harmless),
    "",
    `## SKIPPED (${report.skipped.length})`,
    "",
    ...list(report.skipped),
    "",
  ].join("\n");
}

const ENTITIES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(value: string | number): string {
  return String(value).replace(/[&<>"']/g, (char) => ENTITIES[char] ?? char);
}

const STYLE = `
:root{--ink:#111;--red:#D7263D;--green:#1A7F4B}
*{box-sizing:border-box}
body{margin:0;background:#fff;color:var(--ink);font:16px/1.45 "Inter Tight","Archivo",system-ui,sans-serif}
main{max-width:920px;margin:0 auto;padding:24px 16px 64px}
h1{margin:0;font-size:2rem;text-transform:uppercase;letter-spacing:.04em}
h2{margin:40px 0 12px;border-bottom:3px solid var(--ink);text-transform:uppercase;letter-spacing:.08em;font-size:1.1rem}
code,pre{font-family:"JetBrains Mono",ui-monospace,monospace;font-size:.85rem;font-variant-ligatures:none;font-feature-settings:"liga" 0,"calt" 0}
summary h2{display:inline-block;cursor:pointer}
pre{overflow-x:auto;border:1px solid var(--ink);padding:8px;margin:8px 0}
.score{font-size:clamp(2.4rem,11vw,5rem);font-weight:800;font-variant-numeric:tabular-nums;margin:16px 0 0}
.facts{font-variant-numeric:tabular-nums}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,280px),1fr));gap:16px}
.card{border:2px solid var(--ink);padding:14px;min-width:0;overflow-wrap:anywhere}
.stamp{display:inline-block;transform:rotate(-6deg);border:3px double currentColor;padding:2px 10px;font-weight:800;letter-spacing:.12em;text-transform:uppercase}
.caught .stamp{color:var(--green)}
.atlarge .stamp{color:var(--red)}
.strip{display:flex;overflow-x:auto;list-style:none;margin:0;padding:8px 0}
.strip li{flex:1 0 150px;border-top:4px solid var(--ink);padding:8px 12px 0 0;font-variant-numeric:tabular-nums;font-size:.85rem}
.strip li.gap{border-top:4px dashed var(--ink);text-align:center;font-weight:700}
time{display:block}
footer{margin-top:40px;font-size:.85rem}
`;

function cardHtml(card: MutantCard, kind: string, stamp: string): string {
  const e = escapeHtml;
  const detail =
    card.testFile === undefined || kind !== "caught"
      ? `<p>${e(card.reason)}</p>`
      : `<p>Test: <code>${e(card.testFile)}</code></p><details><summary>Diff and test</summary><pre>${e(card.diff)}</pre>${card.test === undefined ? "" : `<pre>${e(card.test)}</pre>`}</details>`;
  return `<article class="card ${kind}"><span class="stamp">${e(stamp)}</span>
<p><strong>Mutant ${e(card.id)}</strong> · ${e(card.file)}:${e(card.line)} · ${e(card.mutator)}</p>
<pre>${e(card.code)}</pre>
<p>Mutation: <code>${e(card.replacement)}</code></p>
${detail}</article>`;
}

function timelineHtml(entry: TimelineEntry): string {
  const e = escapeHtml;
  if (entry.kind !== "crash") {
    return `<li><time>${e(time(entry.at))}</time>${e(entry.label)}</li>`;
  }
  const seen =
    entry.lastSeen === undefined ? "" : `<time>crashed, last seen ${e(time(entry.lastSeen))}</time>`;
  return `<li class="gap">${seen}${e(entry.label)}<time>${e(time(entry.at))}</time></li>`;
}

function gateHtml(gate: GateRecord): string {
  const e = escapeHtml;
  const url = gate.prUrl;
  const link =
    url === undefined
      ? ""
      : `${url.startsWith("https://") ? `<a href="${e(url)}">${e(url)}</a>` : e(url)} · `;
  return `<p class="facts">PR: ${link}${e(gateText(gate))}</p>`;
}

export function renderHtml(report: NightReport, opening?: Opening): string {
  const e = escapeHtml;
  const heading = (title: string, cards: MutantCard[]) => `<h2>${e(title)} (${e(cards.length)})</h2>`;
  const body = (title: string, cards: MutantCard[], kind: string) =>
    cards.length === 0
      ? "<p>None.</p>"
      : `<div class="cards">${cards.map((card) => cardHtml(card, kind, title)).join("\n")}</div>`;
  const section = (title: string, cards: MutantCard[], kind: string) =>
    `${heading(title, cards)}${body(title, cards, kind)}`;
  const lede =
    opening === undefined
      ? ""
      : `<p>${opening.text.split("\n").map(e).join("<br>")}<br><small>${openingLabel(opening)}</small></p>`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Roll Call · night ${e(report.night)}</title>
<style>${STYLE}</style>
</head>
<body>
<main>
<h1>Roll Call · night ${e(report.night)}</h1>
${lede}
<p class="score">${e(report.scoreBefore)}% → ${e(report.scoreAfter)}%</p>${report.gate === undefined ? "" : `\n${gateHtml(report.gate)}`}
<p class="facts">Projected: ${e(report.killed)} killed + ${e(report.caught.length)} kept of ${e(report.total)} mutants.<br>
Cost ${e(money(report.costUsd))} · crashes ${e(report.crashes)} · resumes ${e(report.resumes)}</p>
<h2>The night</h2>
<ol class="strip">${report.timeline.map(timelineHtml).join("")}</ol>
${section("Caught", report.caught, "caught")}
${section("At large", report.atLarge, "atlarge")}
${section("Harmless", report.harmless, "harmless")}
<details><summary>${heading("Skipped", report.skipped)}</summary>${body("Skipped", report.skipped, "skipped")}</details>
<footer>${e(report.target)}</footer>
</main>
</body>
</html>
`;
}

const OPENING_INSTRUCTIONS = `You open the morning report of a night spent writing tests against surviving mutants.
Answer with exactly two short lines of plain text and nothing else. Do not write any numbers.`;

const OPENING_TIMEOUT_MS = 60_000;

/** Two lines from the model, or undefined when it fails or answers with something else. */
async function writeOpening(model: ModelProvider, report: NightReport): Promise<string | undefined> {
  const tools = new ToolRegistry().register(
    tool({
      name: "keep",
      description: "keep",
      inputSchema: { type: "object", additionalProperties: true },
      execute: async (nodes) => ({
        text: String((nodes as { opening?: { content?: unknown } }).opening?.content ?? ""),
      }),
    }),
  );
  const spec = {
    id: "opening",
    name: "Opening",
    instructions: OPENING_INSTRUCTIONS,
    model: model.id,
    tools: [],
  };
  const describe = (cards: MutantCard[]) =>
    cards.map((card) => `${card.file} ${card.mutator}`).join("; ") || "none";
  const input = [
    `Tests kept for: ${describe(report.caught)}`,
    `Still uncaught: ${describe(report.atLarge)}`,
    `The process crashed during the night: ${report.crashes > 0 ? "yes" : "no"}`,
  ].join("\n");
  const workflow = defineWorkflow({
    id: "opening",
    name: "opening",
    steps: [
      inputStep(),
      agentStep("opening", spec, { input }),
      toolStep("keep", "keep", { inputFrom: "nodes" }),
      outputStep("final", { inputFrom: "input" }),
    ],
    edges: [workflowEdge("input", "opening"), workflowEdge("opening", "keep"), workflowEdge("keep", "final")],
  }).workflow;
  const runner = new AgentWorkflowRunner({
    runtime: new OmegaRuntime({ tools, providers: new ProviderRegistry().register(model) }),
    agents: [spec],
  });
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("timed out")), OPENING_TIMEOUT_MS);
  });
  try {
    const run = await Promise.race([runner.run(workflow, { input: {} }), late]);
    const step = run.steps.find((candidate) => candidate.nodeId === "keep");
    const text = (step?.output as { content?: { text?: string } } | undefined)?.content?.text ?? "";
    const lines = text
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line !== "");
    // Numbers come from the ledger only, so an opening that states one is dropped.
    const usable = run.status === "succeeded" && lines.length > 0 && !/\d/.test(text);
    return usable ? lines.slice(0, 2).join("\n") : undefined;
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}

export function discordMessage(report: NightReport, link: string): string {
  return [
    `Night ${report.night}: score ${report.scoreBefore}% → ${report.scoreAfter}% (projected)`,
    `Kept ${report.caught.length} · at large ${report.atLarge.length} · harmless ${report.harmless.length}`,
    `Cost ${money(report.costUsd)}`,
    `Crashes survived: ${report.crashes}`,
    `Report: ${link}`,
  ]
    .map(oneLine)
    .join("\n");
}

/** Never puts the webhook URL, or an error that may quote it, in the log. */
async function postDiscord(webhook: string, content: string, log: (line: string) => void) {
  try {
    const response = await fetch(webhook, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ content, allowed_mentions: { parse: [] } }),
      signal: AbortSignal.timeout(10_000),
    });
    await response.body?.cancel();
    log(response.ok ? "discord: report posted" : `discord: post failed (HTTP ${response.status})`);
  } catch {
    log("discord: post failed (no response)");
  }
}

export interface ReportOptions {
  /** Writes the two-line opening; without it the report has none. */
  model?: ModelProvider;
  log?: (line: string) => void;
  /** Read for `DISCORD_WEBHOOK_URL` and `STAKEOUT_REPORT_URL`. */
  env?: NodeJS.ProcessEnv;
}

/** Writes `report.md` and `report.html` into the night folder and tells Discord. */
export async function writeReport(nightDir: string, options: ReportOptions = {}): Promise<NightReport> {
  const { model, env = process.env, log = () => {} } = options;
  const report = collectReport(nightDir, (message) => log(`warning: ${message}`));
  const text = model === undefined ? undefined : await writeOpening(model, report);
  // Omega's scripted providers record their `requests`; a provider that calls a model does not.
  const opening =
    model === undefined || text === undefined ? undefined : { text, scripted: "requests" in model };
  const html = path.join(nightDir, "report.html");
  writeFileSync(path.join(nightDir, "report.md"), renderMarkdown(report, opening));
  writeFileSync(html, renderHtml(report, opening));
  log(`report written to ${html}`);
  if (env.DISCORD_WEBHOOK_URL) {
    const link = env.STAKEOUT_REPORT_URL || html;
    await postDiscord(env.DISCORD_WEBHOOK_URL, discordMessage(report, link), log);
  }
  return report;
}

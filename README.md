# Stakeout

**Your tests run every line. They still miss bugs. Stakeout finds the ones they miss, overnight, and brings back tests that catch them, proven.**

Stakeout is a crew of agents that works on your repo while you sleep. It plants small bugs in your code (mutation testing), finds the ones your test suite does not notice, writes one test for each, and keeps a test only when the code proves it works. In the morning you get a short report and a pull request. It never merges anything: a person decides.

Built for **Night Shift** (WeMakeDevs × Sonar × Future AGI). Written with [Tirion](https://www.tirioncode.com/), runs on [Omega](https://github.com/future-agi/omega), checked by [SonarQube Cloud](https://sonarcloud.io/project/overview?id=Investorquab_mutant-night).

**The morning reports from the first real night:** [stakeout-reports.vercel.app](https://stakeout-reports.vercel.app)

## Why

Coverage tells you which lines your tests *ran*, not whether they would *notice* a change. Mutation testing measures that: it changes `>` to `>=`, removes a line, flips a condition, and checks whether any test fails. Each change that survives is a gap in the suite. On a real project the list is long (391 survivors on one package of [Owo-ledger](https://github.com/Investorquab/Owo-legder)), so nobody works through it and the report gets ignored. Stakeout works through it for you, one survivor at a time, and only hands back what it can prove.

## How a night works

```mermaid
flowchart LR
  M[Mutator<br/>Stryker] --> T[Triage<br/>Omega agent]
  T -- worth a test --> W[Test Writer<br/>Tirion, as an Omega subagent]
  T -- harmless / skip, with a reason --> L[(Ledger)]
  W --> R[Referee<br/>no model]
  R -- refused, with the output --> W
  R -- kept / refused --> L
  L --> G[Gatekeeper<br/>branch, PR, SonarQube gate]
  L --> P[Reporter<br/>Markdown, Roll Call page, Discord]
```

| Role | What it does | Model |
| --- | --- | --- |
| **Mutator** | Runs Stryker on the target and lists the survivors. | none |
| **Triage** | For each survivor, decides *write a test*, *harmless* (an equivalent mutant: it explains why) or *skip*, with a hint for the writer. Answers JSON only; an unreadable answer is retried once, then skipped. | small, cheap |
| **Test Writer** | Tirion, run headless as an Omega `CommandSubagentRunner` worker in a scratch copy of the repo with no inherited environment. It must create exactly one new test file and change nothing else. | small or mid |
| **Referee** | Plain code, no model. Keeps a test only if it passes **3 times** on the real code, **fails** on the mutant without timing out, and the **whole suite** stays green. Otherwise refuses it with a reason; the writer gets one more try with that reason. | none |
| **Gatekeeper** | Puts the kept tests on a `stakeout/<night>` branch, runs the suite with all of them together, opens a PR, and posts the SonarQube quality gate result on it. **Never merges.** | none |
| **Reporter** | Writes the morning report from the ledger: score before → projected after, the night's timeline (crashes and resumes included), each test with the mutant it catches, everything refused or harmless with the reason, the cost. A model writes only the two-line opening, and the page says so. Sends a five-line Discord message. | small (opening only) |

### Pull the plug

Every step is recorded in an append-only, fsync'd ledger (`runs/<night>/ledger.jsonl`), and each mutant's Omega workflow saves a checkpoint after every step. Kill the process at any point (`kill -9`, a reboot, a lost machine) and run the same command again: finished mutants are skipped entirely (no model call, no writer, no referee), and the one in flight resumes from its checkpoint. The log says so: `resumed: 15 of 391 done, mutant 101 was in flight`. A test in the suite does exactly this on every run (`apps/crew/test/stop.test.ts`).

**With live models:** [`runs/plug-live-2026-12-22/`](runs/plug-live-2026-12-22/) is a real run of [`scripts/plug-test.sh`](scripts/plug-test.sh). It waits until Tirion is writing the third test, then runs `kill -9` on the whole process group (crew, Omega and Tirion), and runs the same command again. Its `terminal.log` shows `resumed: 2 of 23 done, mutant 5 was in flight`, then all 23 survivors done, none twice.

### What it will not do

- It writes **tests only**. It never edits your source code.
- It never merges. The PR says: *"Opened by Stakeout's Gatekeeper. It never merges: a person decides."*
- It never reports a number a model made up. All counts come from the ledger and Stryker's report.
- It stops at a spending limit (`STAKEOUT_BUDGET_USD`) and on Ctrl-C, after the current step, and says why.

## Try it (no keys, about 3 minutes)

Needs Node ≥ 22.18 and pnpm.

```bash
git clone https://github.com/Investorquab/stakeout.git
```
```bash
cd stakeout && pnpm install && pnpm build && (cd fixtures/sample && pnpm install --ignore-workspace)
```
```bash
apps/crew/node_modules/.bin/tsx apps/crew/src/index.ts night --target fixtures/sample --night demo --scripted
```

`--scripted` uses Omega's scripted test models and a bundled fake writer, so it needs no network. Open `runs/demo/report.html` for the morning report, and `runs/demo/night.log` for the log. Kill it halfway and run the same command again to watch it resume.

## Run a real night

1. Copy `.env.example` to `.env` and fill it: an OpenAI-compatible endpoint and key for the models (`NOUS_BASE_URL`, `NOUS_API_KEY`), the triage, writer and report model names, `STAKEOUT_BUDGET_USD`, optionally `DISCORD_WEBHOOK_URL`.
2. Install Tirion and point it at the same endpoint.
3. Add a `stakeout.config.json` to the target (test commands, test globs, Stryker command; `workspaceRoot` for a package inside a monorepo; optionally `checkCommands`, such as `["pnpm exec tsc --noEmit"]`, which the Gatekeeper runs there and which must all pass before it pushes). `deploy/setup-target.sh` writes it, plus Stryker's config, for each package.
4. Run `stakeout night --target <dir>`, or on a server use `deploy/night.sh` under the systemd unit in `deploy/`, which brings the night back after a crash or a reboot. See [`deploy/README.md`](deploy/README.md).
5. In the morning: `stakeout gate --night <id> --target <dir>` opens the PR (`--dry-run` stops before pushing).

## Results: the first real night

On [Owo-ledger](https://github.com/Investorquab/Owo-legder), a real TypeScript monorepo (a crypto tax ledger), on a small VPS under systemd, from **2026-12-22 01:16:41 UTC**, unattended. Every number comes from the ledgers in [`runs/`](runs/).

| Package | Survivors | Worked through | Tests kept | Refused | Harmless (with a reason) | Cost | Mutation score |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `packages/core` | 391 | 369, then stopped at its $10 limit | **335** | 4 | 16 (and 14 skipped) | $10.00 | 61.4% → **96.3% measured** (91.8% projected) |
| `packages/sources` | 213 | all 213 | **207** | 0 | 6 | $5.66 | 62.6% → **96.7% measured** (89.6% projected) |
| `apps/web` | 749 | 12, then the server was retired (about 11:44 UTC) | 3 | 1 | 8 | $0.07 | 43.8% before; no PR |

- **Time:** core ran 01:16 → 07:14 UTC, sources 07:14 → 10:59, web 10:59 → about 11:44. Nobody touched it for **9 h 43 min**: the supervisor log shows the start at 01:16:41 and the end of sources at 10:59:44 ([`runs/supervisor.log`](runs/supervisor.log); how to read it in [`runs/README.md`](runs/README.md)).
- **Cost:** under $16 of model spend for 542 proven tests, about 3 cents each.
- **Kept on the first try:** 537 of 542. The Referee's refusals were tests that did not catch their mutant (3) or a writer that broke the rules (1).
- **Checked again by hand:** 8 kept tests picked at random were re-judged on a clean checkout; all 8 were kept again.
- **Measured on core:** Stryker was run again on the pull request's branch with all 335 tests in place: **1057 of 1098 mutants killed, 96.27%** (from 675 of 1100, 61.36%), with the same config and mutants. Higher than projected because one test often catches several mutants. The report is in `runs/2026-12-22-vps-core/after/`.
- **Measured on sources:** 743 of 768 mutants killed, **96.74%** (from 481, 62.63%). Pull request [Investorquab/Owo-legder#2](https://github.com/Investorquab/Owo-legder/pull/2). Here the Gatekeeper's new repo checks caught the night's type and lint errors and refused to push; after they were fixed, SonarQube's gate failed on 3.5% duplication, and after the setup was shared it passed (0.4%), with the score unchanged.
- **"Projected"** means: if every kept test is merged. The Gatekeeper runs them all together before opening the pull request and drops any that break the suite (none were dropped for core).
- **The pull request:** [Investorquab/Owo-legder#1](https://github.com/Investorquab/Owo-legder/pull/1). SonarQube's gate on it **failed** at first, on duplicated lines in the new tests (12.4%, limit 3%: 335 files repeating the same setup), and the repo's own `tsc` and `biome` found 13 type errors and 71 lint errors that the Referee, which only runs tests, had not looked for. The gate was not weakened: Tirion moved the setup into shared helpers and fixed the errors without changing any assertion (642 tests before and after). The gate now **passes** (2.0% duplication). The Gatekeeper has since learned to run the target's own checks (`checkCommands`) before it opens a pull request.

**What went wrong, honestly:**
- The first start on the VPS failed three times with `tsx: not found` (a bug in `deploy/night.sh`, now fixed); the unit was fixed and restarted at 01:16:41 before the night began.
- Before the VPS, a night started in a cloud container. The container was replaced twice in its first half hour. Each time the crew resumed from its ledger without repeating a finished mutant (`resumed: 15 of 391 done, mutant 101 was in flight`), but a person had to restart it, so it does not count as unattended. It is kept in [`runs/cloud-2026-12-22/`](runs/cloud-2026-12-22/), with every intervention in its `operator-notes.md`.
- The web night was cut off when the VPS was retired at about 11:44 UTC, after 12 of its 749 survivors. Its ledger has no end line; its report was written afterwards from the ledger as it stood.
- Core hit its spending limit with 22 survivors never reached. The report shows the budget stop in its timeline, but it does not list those 22 yet; they are the survivors in its `mutation.json` with no line in the ledger. Listing them is the next fix.

## How it was built

- **Tirion** wrote the product code. Every feature, fix and SonarQube finding went to Tirion headless (`tirion --prompt`), on models served through an OpenAI-compatible API (Nous Research). All 23 prompts are in [`docs/tirion-prompts/`](docs/tirion-prompts/), in order, with what each run cost. At night, Tirion is also the crew's Test Writer.
- **AI tools used besides Tirion:** **Claude Code** planned the work, wrote the prompts for Tirion, reviewed every change, ran `pnpm check` before every commit, made the commits, and wrote the docs and the ops scripts (`scripts/plug-test.sh`). It did not write product features. The crew's own models (Omega's triage agent and the report's opening) are Claude models served through Nous Research.
- **Omega** runs the crew: one workflow per mutant (triage agent → writer subagent → referee tool), with checkpoints and resume.
- **SonarQube Cloud** checks every push to `main` (Automatic Analysis, quality gate "Sonar way", not weakened). Every finding so far was fixed in the code, never suppressed: two slow regular expressions, a path traversal in the test fake writer, a `PATH` lookup, and an `npx` call that could download packages.

## Repository

```
packages/core   Stryker report reader, mutant applier, Referee, ledger
apps/crew       the crew on Omega, CLI, report, Gatekeeper
fixtures/sample a small project with weak tests, for tests and the demo
deploy/         server setup and the systemd unit
runs/           real nights: logs, ledgers, reports (start with runs/README.md)
scripts/        the pull-the-plug test with live models
docs/           the Tirion prompts that built it
```

`pnpm check` runs lint, typecheck, all tests and the build.

## Licence

MIT. See [LICENSE](LICENSE).

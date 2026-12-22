Stakeout, job B: night safety and the morning report, in `apps/crew`. Budget is tight: read only `apps/crew/src`, `apps/crew/test`, and `packages/core/src/ledger.ts`; the crew already works (see `test/night.test.ts`). Don't browse Omega internals. `pnpm check` must pass at the end. Do not commit.

## 1. Stopping safely
- SIGINT/SIGTERM: finish the current step, record `night_stopped` (reason `signal`), log it, exit 0. A rerun of the same command carries on.
- Budget: `STAKEOUT_BUDGET_USD` (env) or `--budget <usd>`. Before each mutant, if the ledger's summed `costUsd` ≥ budget: record `night_stopped` (reason `budget`), log `stopped: budget $X of $Y spent`, end cleanly.
- Pull-the-plug test (the hackathon's key test): run `stakeout night --scripted` on a temp copy of `fixtures/sample` in a child process; make the fake writer wait on a flag file for one chosen mutant; when it is waiting, SIGKILL the child; rerun the same command to the end. Assert: night.log has the `resumed:` line naming that mutant as in flight; every mutant finished before the kill has exactly one fake-writer invocation (the fake writer appends `<mutantId>` to an invocations file); the night finishes; ledger totals are right.
- Tests for the budget stop and SIGINT.

## 2. Reporter (`src/report.ts`, run at the end of every night and by `stakeout report --night <id>`)
All numbers come from the ledger and `mutation.json`, never from a model.
- `runs/<night>/report.md`: score before (and the projected score after: killed + kept, over the same total), the night timeline (start, each crash/resume, stops, finish, with times), CAUGHT (each kept test: file, the mutant `file:line mutator`, its diff), AT LARGE (refused, with reason), HARMLESS (with triage's reason), SKIPPED, cost, crashes and resumes.
- `runs/<night>/report.html`: one self-contained static page (inline CSS, no external requests, no JS needed) in the "Roll Call" design: plain white page, ink-black text, one signal red (#D7263D) for AT LARGE and one green (#1A7F4B) for CAUGHT, rotated rubber-stamp labels, a big before → after score with tabular figures, mutant "cards" like a wanted list (code line in monospace, the mutation, the stamp, the test or the reason), and the night timeline as a horizontal strip with the crash shown as a gap labelled "picked up at mutant N". Font stack: "Inter Tight", "Archivo", system-ui; code "JetBrains Mono", ui-monospace. Escape every value from the report (HTML-encode). Readable on a phone.
- Optional model touch: an Omega agent (same model setup as triage; scripted in `--scripted`) writes ONLY a two-line opening; the page labels it "written by the crew's model". If the call fails, skip it.
- Discord: if `DISCORD_WEBHOOK_URL` is set, POST a 5-line message (score before → after, kept / at large / harmless counts, cost, crashes survived, path or URL of the report from `STAKEOUT_REPORT_URL` if set). Never log the webhook URL. Test with a local HTTP server.
- Tests: report numbers equal ledger totals; HTML escapes a `<script>` in a mutant's code; Discord message posted to a local server.

Report: files changed, the plug test's invocation counts, `pnpm check` result.

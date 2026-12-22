Next step for Mutant Night: the crew itself, on Omega. Read the repo first (packages/core has the Stryker reader, mutant applier, Referee and ledger). Keep the style; `pnpm check` must pass; do not commit.

Omega's source and docs are checked out (read only) at `private/hackathon/src/omega`. The published packages are `@future-agi/omega-core`, `@future-agi/omega-sdk` and `@future-agi/omega-memory` 1.4.x (the docs import them as `@omega/core`; use the `@future-agi/` names). Study before writing code:
- `examples/cookbook/39-crash-safe-workflow` (defineWorkflow, AgentWorkflowRunner, checkpoints, `runner.resume`),
- `examples/cookbook/45-triage-handoff-desk` and `46-planner-solver-verifier-team` (agents with roles, handoffs, `defineTeam`),
- `examples/cookbook/52-supervise-cli-subagents` and `docs/public-docs/how-to/multi-agent/supervise-cli-coding-agents.md` (CommandSubagentRunner, LocalSandbox with inheritEnv false, SubagentSupervisor),
- `docs/public-docs/integrations/models/openai-compatible.md` (`chatCompletionsModel`), and Omega's scripted test models (`@future-agi/omega-core/testing`: `liveOrScripted`, echo/scripted providers).
Use Omega's real APIs as those files show them; do not invent APIs. If something needed doesn't exist, say so in your report.

## What to build in `apps/crew`

The crew works on a target JS/TS project for one night. Roles, each its own Omega agent or step, handing work on in this order:
1. **Mutator** (tool step, no model): runs Stryker in the target (command from config) unless `runs/<night>/mutation.json` already exists, copies the report there, lists survivors with core's `survivors()`, records `night_started` once.
2. **Triage** (Omega agent on a cheap model): for one survivor, sees the mutant diff, the function around it, and the names of tests that cover it. Answers JSON only: `{"decision": "write" | "harmless" | "skip", "reason": string, "hint": string}`. "harmless" means an equivalent mutant (behaviour can't change) and must say why. Invalid JSON = one retry, then "skip" with reason "triage unreadable".
3. **Test Writer** (a command-line coding agent run as an Omega subagent worker with CommandSubagentRunner, in a LocalSandbox rooted in a scratch copy of the target, inheritEnv false, passing only the env vars it needs): gets a task text with the mutant diff, the source file, the existing test file(s) for it, the triage hint, and, on a retry, the Referee's refusal reason and output. It must create ONE new test file. The worker command comes from config (`writer.command`, argv array with `{taskFile}` placeholder). After it exits, find the single new test file in the scratch copy; zero or several new files, or any changed non-test file = refused `writer_broke_rules`.
4. **Referee** (tool step, no model): core's `judgeTest`. Up to 2 writer attempts per mutant; the second gets the refusal.
5. **Reporter** (at the end of the night, Omega agent): writes `runs/<night>/report.md` from the ledger: score before, mutants judged, kept tests with the mutant each catches, refused with reasons, harmless with reasons, skipped, cost, crashes and resumes. The numbers come from the ledger, never from the model; the model only writes the two-line opening and one line per "needs you" item, and the report says so.

Steps 2-4 for one survivor are one Omega workflow run with a checkpoint saved to `runs/<night>/checkpoints/<mutant-id>.json` after every superstep (atomic write: tmp + rename). The night loop:
- opens the ledger; if it already has events, calls `resume()` and logs `resumed: N of M done, mutant X was in flight`;
- skips finished mutants entirely (no model call, no worker, no referee);
- for the in-flight mutant: if a checkpoint exists, resumes the workflow from it with `runner.resume`; otherwise starts it again;
- records `mutant_started` before and `mutant_judged`/`mutant_skipped` after each one;
- stops cleanly on SIGINT/SIGTERM after the current step, and on a budget limit (`MN_BUDGET_USD`, cost from the model usage the runtime reports plus the writer's reported cost if any), writing why in the log.

Every step writes one human-readable timestamped line to `runs/<night>/night.log` (e.g. `2026-12-17T02:14:07Z mutant 37 cart.js:12 ConditionalExpression  triage=write  writer attempt 1  referee=kept (3.1s)`).

CLI: `mutant-night night --target <dir> [--night <id>] [--max-mutants N] [--scripted]`, re-running the same command resumes. `--scripted` uses scripted models (no network) and the bundled fake writer, for tests and for judges with no keys.

Config: `mutant-night.config.json` in the target (testFile command template, suite command, test globs, stryker command, writer command) with defaults that work for a vitest project; models from env (`NOUS_BASE_URL`, `NOUS_API_KEY`, `MN_TRIAGE_MODEL`, `MN_REPORT_MODEL`). Add a config for `fixtures/sample`.

A fake writer for tests and scripted mode: `apps/crew/test/fake-writer.mjs` reads the task file and writes a known-good test for a few known sample survivors (and a deliberately weak one for one survivor, so a refusal shows up).

## Tests (scripted models, fake writer, real Stryker report from the sample copied to the night dir to save time)
- A full scripted night on a copy of `fixtures/sample`: every survivor ends judged or skipped; at least one kept, one refused, one harmless; the report numbers equal the ledger's.
- **Pull the plug:** run the night in a child process, SIGKILL it while a mutant is in the writer step (the fake writer can wait on a flag file), restart: the log shows the resume line, finished mutants are not re-run (count fake-writer invocations per mutant id, written to a file), and the night completes.
- Triage invalid JSON → retry → skip.
- Budget stop.
Report the scripted night's numbers and the plug test's counts.

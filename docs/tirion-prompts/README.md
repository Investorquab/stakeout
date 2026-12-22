# How Tirion built Stakeout

Every change to Stakeout's product code was a Tirion run like this one, headless, in this repository:

```bash
tirion --prompt @docs/tirion-prompts/m3c-gatekeeper.md --access workspace --allow-network \
  --prompt-permission-mode allow-and-record --build-base-model '~anthropic/claude-sonnet-latest' \
  --timeout 1200 --max-model-requests 30
```

These are the prompts, in order, exactly as they were sent. Each row has Tirion's own last line: how the run ended and what it cost, as Tirion reported it. Claude Code wrote the prompts and reviewed each result. It ran `pnpm check` before committing, and SonarQube checked each push.

The `m4` prompts ran in [Owo-ledger](https://github.com/Investorquab/Owo-legder), not here: they cleaned up the overnight tests in pull requests #1 and #2. They moved shared setup into helpers and fixed the type and lint errors, without changing any assertion.

The first big job, `m2a-crew`, was cancelled after an hour and $43.98: the prompt was too broad, and it ran on the largest model. It was split into smaller jobs on a mid-size model, starting with `m2a1`, and every prompt after it sets a scope, a timeout and a request limit. Total across all runs: **$78.86**.

| Prompt | First line | Result (from Tirion's log) |
| --- | --- | --- |
| [m0-skeleton](m0-skeleton.md) | Set up this empty repository as the start of "Mutant Night", a TypeScript pnpm monorepo. Do only the skeleton  | completed in 3m 19s, $1.23 |
| [m1a-stryker](m1a-stryker.md) | Next step for Mutant Night (read the repo first; it is a pnpm TypeScript monorepo; keep its style; `pnpm check | completed in 5m 13s, $3.57 |
| [m1b-referee](m1b-referee.md) | Next step for Mutant Night (read the repo and its existing core code first; keep the style; `pnpm check` must  | completed in 10m 37s, $5.89 |
| [m2a-crew](m2a-crew.md) | Next step for Mutant Night: the crew itself, on Omega. Read the repo first (packages/core has the Stryker read | cancelled, $43.98 |
| [m2a1-crew-core](m2a1-crew-core.md) | Mutant Night, job A of 2: the crew's per-mutant pipeline and night loop in `apps/crew`. Budget is tight: do NO | completed in 14m 09s, $5.12 |
| [m2b-night-safety-report](m2b-night-safety-report.md) | Stakeout, job B: night safety and the morning report, in `apps/crew`. Budget is tight: read only `apps/crew/sr | completed in 9m 08s, $1.29 |
| [m2c-sonar-report-fixes](m2c-sonar-report-fixes.md) | Stakeout: fix the SonarQube quality gate and three report problems. Budget is tight: touch only the files name | completed in 8m 59s, $1.31 |
| [m2d-test-git-env](m2d-test-git-env.md) | One-line test fix, nothing else. In `apps/crew/test/report.test.ts`, the test "names the target without local  | completed in 22s, $0.15 |
| [m2e-sonar-2](m2e-sonar-2.md) | Stakeout: two SonarQube findings still fail the gate. Fix the design, never suppress. Touch only the files nam | completed in 4m 32s, $1.05 |
| [m2f-cost](m2f-cost.md) | Stakeout: the live test showed the night's cost as $0.0000, so the budget stop can't work. Fix cost accounting | completed in 5m 11s, $1.32 |
| [m2g-monorepo](m2g-monorepo.md) | Stakeout: support targets inside a monorepo. Live failure on Owo-ledger (`packages/core` of a pnpm workspace): | completed in 11m 47s, $1.84 |
| [m2r-rename](m2r-rename.md) | Small, mechanical job: rename the project from "Mutant Night" to "Stakeout". Budget is tight: use grep/sed, do | completed in 4m 53s, $0.85 |
| [m3a-deploy](m3a-deploy.md) | Stakeout: add `deploy/` for running a night on a Linux server (a VPS), unattended. Shell + systemd only; no pr | completed in 5m 45s, $1.48 |
| [m3b-tsx](m3b-tsx.md) | One fix in `deploy/night.sh`, nothing else. On a real server the unit failed with exit 127 `tsx: not found`: l | completed in 18s, $0.15 |
| [m3c-gatekeeper](m3c-gatekeeper.md) | Stakeout: the Gatekeeper, the crew's last role. Read `apps/crew/src/index.ts`, `night.ts`, `report.ts` and `pa | completed in 5m 19s, $1.14 |
| [m3d-npx](m3d-npx.md) | One SonarQube finding, nothing else: shell:S6505 at `deploy/setup-target.sh:69`: '"npx" can install packages o | completed in 31s, $0.26 |
| [m3e-moved](m3e-moved.md) | Stakeout: let the Gatekeeper gate a night that ran on another machine. Today `stakeout gate --night <id> --tar | completed in 3m 28s, $0.59 |
| [m3f-gate-checks](m3f-gate-checks.md) | Stakeout: the Gatekeeper must not open a pull request that breaks the target repo's own checks. On the first r | completed in 6m 27s, $1.14 |
| [m4a-owo-dedupe](m4a-owo-dedupe.md) | You are in Owo-ledger (a pnpm monorepo), on branch stakeout/2026-12-22-vps-core. That branch adds 335 test fil | completed in 2m 07s, $0.03 |
| [m4b-owo-dedupe-all](m4b-owo-dedupe-all.md) | Continue the deduplication you started on this branch (packages/core/test/helpers/uk-2026.ts already exists an | completed in 5m 12s, $0.09 |
| [m4c-owo-types-dupes](m4c-owo-types-dupes.md) | Owo-ledger, branch stakeout/2026-12-22-vps-core (tests added overnight under packages/core/test/, already part | completed in 15m 38s, $6.23 |
| [m4d-owo-sources-fix](m4d-owo-sources-fix.md) | Owo-ledger, branch stakeout/2026-12-22-vps-sources: 207 test files added overnight under packages/sources/test | completed in 1m 45s, $0.03 |
| [m4e-owo-sources-dedupe](m4e-owo-sources-dedupe.md) | Owo-ledger, branch stakeout/2026-12-22-vps-sources: test files added overnight under packages/sources/test/. S | completed in 7m 22s, $0.12 |
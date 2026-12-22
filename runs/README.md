# runs/

Everything Stakeout produced on real targets. Nothing here was edited by hand, except one thing: the VPS hostname is replaced by `vps` in `vps-journal.txt`.

## The six-hour unattended run (for judges)

**[`supervisor.log`](supervisor.log)**: the VPS supervisor under systemd. It started at **2026-12-22 01:16:41 UTC**, and nobody touched it afterwards:

```
2026-12-22T01:16:41Z supervisor started for 2026-12-22-vps
2026-12-22T07:14:07Z night 2026-12-22-vps-core ended
2026-12-22T10:59:44Z night 2026-12-22-vps-sources ended
```

That is **9 h 43 min** of unattended work, followed by the start of the web night, which ran until the server was retired at about 11:44. Every step has its own timestamped line in each night's `night.log`:

- [`2026-12-22-vps-core/night.log`](2026-12-22-vps-core/night.log): 01:16:47 → 07:14:07, 1,781 lines
- [`2026-12-22-vps-sources/night.log`](2026-12-22-vps-sources/night.log): 07:14 → 10:59
- [`2026-12-22-vps-web/night.log`](2026-12-22-vps-web/night.log): 10:59 → 11:44
- [`vps-journal.txt`](vps-journal.txt): systemd's own journal for the unit

The three crashes at 01:15 come before the night itself: they were a `tsx: not found` bug in `deploy/night.sh`, now fixed. The night was started cleanly at 01:16:41.

## What each folder holds

Each night folder holds:
- `night.log`: one line per step;
- `ledger.jsonl`: the append-only record every number comes from;
- `mutation.json`: the Stryker report the night started from;
- `report.md` and `report.html`: the morning report;
- `kept/`: each kept test, by mutant id;
- `tasks/`: what the test writer was given;
- `checkpoints/`: the Omega workflow checkpoints;
- `after/mutation.json`, where present: Stryker run again on the pull request's branch.

| Folder | What it is |
| --- | --- |
| `2026-12-22-vps-core` | Owo-ledger `packages/core`. 391 survivors: 335 kept, 4 refused, 16 harmless, 14 skipped; stopped at its $10 limit. Became [Owo-legder#1](https://github.com/Investorquab/Owo-legder/pull/1): 61.4% → 96.3% measured. |
| `2026-12-22-vps-sources` | `packages/sources`. 213 survivors: 207 kept, 0 refused, 6 harmless; $5.66, finished. Became [Owo-legder#2](https://github.com/Investorquab/Owo-legder/pull/2): 62.6% → 96.7% measured. |
| `2026-12-22-vps-web` | `apps/web`. 749 survivors; 12 done (3 kept, 1 refused, 8 harmless, $0.07) when the VPS was retired at about 11:44 UTC. The night was cut off, not stopped, so its ledger has no end line. Its report was written afterwards from the ledger as it was. |
| `plug-live-2026-12-22` | **The pull-the-plug test, with live models.** `scripts/plug-test.sh` started a night on `fixtures/sample` and waited until two mutants were judged and Tirion was writing the third. It then ran `kill -9` on the whole process group (crew, Omega, Tirion) and ran the same command again: `resumed: 2 of 23 done, mutant 5 was in flight`. All 23 were finished (23 kept), none twice; $0.22. `terminal.log` is the timestamped terminal output. |
| `cloud-2026-12-22` | The first attempt, in a cloud container, from 00:07 UTC. The container was replaced twice (at about 00:20 and 00:37) and the crew resumed from its ledger each time: `resumed: 15 of 391 done, mutant 101 was in flight`, then `resumed: 25 of 391 done, mutant 179 was in flight`. A person restarted it each time, so it does not count as unattended; `operator-notes.md` lists every intervention. The night was moved to the VPS at 00:44. |
| `probe-core`, `probe2-core` | Two short trials on `packages/core`. The first found a bug: the Referee copied only the package, not the monorepo. The second ran after the fix. |

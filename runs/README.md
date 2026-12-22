# runs/

What Stakeout produced on real targets. Each night folder holds `night.log` (one line per step), `ledger.jsonl` (the append-only record every number comes from), `mutation.json` (Stryker's report the night started from), `report.md` / `report.html` (the morning report), `kept/` (each kept test, by mutant id), `tasks/` (what the test writer was given) and `checkpoints/` (Omega workflow checkpoints).

| Folder | What it is |
| --- | --- |
| `probe-core`, `probe2-core` | Two short trials on Owo-ledger's `packages/core` (cloud). The first found a bug: the Referee copied only the package, not the monorepo, so every test "failed on the real code". The second ran after the fix. |
| `2026-12-22-vps-core`, `-sources`, `-web` | The first real night, on the developer's VPS under systemd, started 2026-12-22 01:16:41 UTC. |
| `supervisor.log` | The VPS supervisor: start, crashes, restarts, each night's end. |
| `vps-journal.txt` | `journalctl --user -u stakeout-night` from the VPS. The machine's hostname is replaced by `vps` on every line; nothing else was changed. |

Before the VPS night, a night started in a cloud container on 2026-12-22 00:07 UTC. The container was replaced twice (at about 00:20 and 00:30 UTC); the crew resumed from its ledger each time without repeating finished mutants, but a person restarted it, so it does not count as unattended and its folder is not included. Its record is in the README's notes.

# Operator notes for the 2026-12-22 night (written by the cloud session, as it happened)

- 00:07:21Z first supervisor started (core, then sources).
- ~00:20Z the cloud machine was replaced (machine up since 00:21:26Z); all processes died. Core ledger shows mutant 101 in flight.
- 00:22:27Z a follow-on script meant to run apps/web after the first supervisor began early, because that supervisor was gone; it got as far as starting Stryker for web. Stopped by the operator at ~00:23Z.
- Changed to one lock-protected supervisor (core, sources, web). If the machine is replaced again, the hourly check-in restarts it and notes it here. Restarted at 00:24:00Z.
- 00:38:21Z the machine had been replaced again (up since 00:37:21Z; last crew log 00:29:25Z, mutant 179 in flight). Supervisor restarted by the operator at 00:38:21Z.
- 00:44:20Z cloud night stopped by the operator (SIGINT) to move the night to the developer's VPS; the cloud runs stay as the record of two machine replacements and resumes.

Stakeout: fix the SonarQube quality gate and three report problems. Budget is tight: touch only the files named. `pnpm check` must pass at the end. Do not commit. Fix the code; never suppress a rule (no NOSONAR, no ignore comments).

SonarQube Cloud issues (the gate fails on security rating):
1. typescript:S8786 `apps/crew/src/night.ts:94`: "Simplify this regular expression to reduce its runtime, as it has super-linear performance due to backtracking." Rewrite without backtracking-prone patterns (e.g. replace `\s*\n\s*` style regexes with split/trim, keep behaviour).
2. typescript:S8786 `apps/crew/src/pipeline.ts:171`: same rule; same kind of fix.
3. jssecurity:S8707 `apps/crew/test/fake-writer.mjs:4`: "Path Traversal via faulty LLM-supplied CLI arguments." The task-file path comes from argv. Resolve it and refuse it unless it is inside the night's `tasks/` folder (pass that folder via a fixed env var such as `STAKEOUT_TASKS_DIR` set by the crew, or check the resolved path ends in `/tasks/<name>.md` under a resolved base); the same for any other path it opens or writes. Apply the same guard where the crew itself reads the writer's task file if it does.

Report (`apps/crew/src/report.ts`):
4. Honesty: the "written by the crew's model" label must only appear when a real model wrote the opening. In `--scripted` mode label it "scripted opening (no model)"; when the opening is dropped, show no label.
5. Privacy: don't print absolute local paths in report.html/report.md (the footer shows the target's full path). Show the target's folder name only (`path.basename`), or the git remote URL if `git -C <target> remote get-url origin` works and is an https GitHub URL.
6. Code text: add `font-variant-ligatures: none` (and `font-feature-settings: "liga" 0, "calt" 0`) to code/monospace elements so `===` doesn't render as a ligature. Put the SKIPPED section in a `<details>` closed by default with its count in the summary, so CAUGHT / AT LARGE / HARMLESS lead the page.
Add or adjust tests for 3, 4 and 5.

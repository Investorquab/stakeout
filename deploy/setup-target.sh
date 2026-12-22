#!/usr/bin/env bash
# Prepare packages of a pnpm monorepo for a Stakeout night. Safe to run again.
# Usage: deploy/setup-target.sh <repo-dir> <package-dir>...   (package dirs are relative to the repo)
set -euo pipefail

if (($# < 2)); then
  echo "usage: $0 <repo-dir> <package-dir>..." >&2
  exit 2
fi
repo=$(cd "$1" && pwd)
shift

for package in "$@"; do
  package=${package#./}
  package=${package%/}
  dir="$repo/$package"
  # pnpm exits 0 when a filter matches nothing, so check the folder here.
  [[ -f "$dir/package.json" ]] || { echo "no package.json in $dir" >&2; exit 1; }
  echo "== $package"

  # Add Stryker only when it is missing, so a rerun does not move its version.
  if ! node -e '
    const p = require(process.argv[1]);
    const has = (name) => name in { ...p.dependencies, ...p.devDependencies };
    process.exit(has("@stryker-mutator/core") && has("@stryker-mutator/vitest-runner") ? 0 : 1);
  ' "$dir/package.json"; then
    (cd "$repo" && pnpm --filter "./$package" add -D @stryker-mutator/core @stryker-mutator/vitest-runner)
  fi

  if [[ ! -f "$dir/stryker.config.json" ]]; then
    if [[ -d "$dir/src" ]]; then
      sources=src
    elif [[ -d "$dir/lib" ]]; then
      sources=lib
    else
      echo "neither src/ nor lib/ in $dir" >&2
      exit 1
    fi
    cat >"$dir/stryker.config.json" <<JSON
{
  "testRunner": "vitest",
  "coverageAnalysis": "perTest",
  "mutate": ["$sources/**/*.ts", "!**/*.test.ts"],
  "reporters": ["json", "clear-text"],
  "concurrency": 2,
  "plugins": ["@stryker-mutator/vitest-runner"]
}
JSON
  fi

  if [[ ! -f "$dir/stakeout.config.json" ]]; then
    # The way from the package back to the repo, for example "../..".
    root=$(node -e 'console.log(require("node:path").relative(process.argv[1], process.argv[2]) || ".")' "$dir" "$repo")
    cat >"$dir/stakeout.config.json" <<JSON
{
  "workspaceRoot": "$root",
  "tests": {
    "fileCommand": "pnpm exec vitest run {file}",
    "suiteCommand": "pnpm exec vitest run",
    "globs": ["test/**/*.test.ts"]
  },
  "stryker": { "command": "pnpm exec stryker run", "report": "reports/mutation/mutation.json" },
  "referee": { "runs": 3, "timeoutMs": 60000 }
}
JSON
  fi

  # A night on a failing suite is wasted: set -e stops here.
  pnpm --dir "$dir" exec vitest run
done
echo "target ready"

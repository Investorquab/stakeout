#!/usr/bin/env bash
# Night supervisor: one Stakeout night per package, in order, restarted after a crash
# (the crew resumes from its ledger). Run from the Stakeout checkout.
# Usage: deploy/night.sh <repo-dir> <night-prefix> <package-dir>...
set -euo pipefail

if (($# < 3)); then
  echo "usage: $0 <repo-dir> <night-prefix> <package-dir>..." >&2
  exit 2
fi
repo=$(cd "$1" && pwd)
prefix=$2
shift 2
cd "$(dirname "${BASH_SOURCE[0]}")/.."

# pnpm puts tsx in the crew's own node_modules, where npx run from the root does not find it.
tsx=apps/crew/node_modules/.bin/tsx
if [[ ! -x $tsx ]]; then
  echo "$PWD/$tsx is missing: run 'pnpm install' in $PWD" >&2
  exit 1
fi

if [[ -f .env ]]; then
  set -a
  # shellcheck disable=SC1091
  . ./.env
  set +a
fi

mkdir -p runs
done_marker="runs/.$prefix-done"
[[ -f "$done_marker" ]] && exit 0

# One copy only. The lock is freed when the last process holding it ends.
exec 9>runs/.night.lock
flock -n 9 || { echo "another night is already running"; exit 0; }

log() { echo "$(date -u +%FT%TZ) $*" | tee -a runs/supervisor.log; }

# A stopped crew exits 0, so remember the signal: a stop must not count as a finished night.
stopping=0
trap 'stopping=1' TERM INT
stop_if_asked() {
  ((stopping)) || return 0
  log "supervisor stopped by a signal"
  exit 143
}

log "supervisor started for $prefix (machine up since $(uptime -s))"
for package in "$@"; do
  night="$prefix-$(basename "$package")"
  while true; do
    code=0
    "$tsx" apps/crew/src/index.ts night --target "$repo/${package%/}" --night "$night" || code=$?
    stop_if_asked
    ((code == 0)) && break
    log "night $night crashed (exit code $code), restarting in 30 s"
    sleep 30 || true
    stop_if_asked
  done
  log "night $night ended"
done
touch "$done_marker"
log "supervisor finished"

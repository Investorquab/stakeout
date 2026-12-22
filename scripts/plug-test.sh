#!/usr/bin/env bash
# Real pull-the-plug test: live models (Tirion writer, Omega triage), kill -9 mid-mutant, rerun.
cd "$(dirname "$0")/.."
# Needs NOUS_API_KEY (and Tirion on PATH). Usage: scripts/plug-test.sh [night-id]
: "${NOUS_API_KEY:?set NOUS_API_KEY}"
export PATH=$HOME/.local/bin:$PATH
export NOUS_BASE_URL=${NOUS_BASE_URL:-https://inference-api.nousresearch.com/v1}
export STAKEOUT_TRIAGE_MODEL=${STAKEOUT_TRIAGE_MODEL:-'~anthropic/claude-haiku-latest'}
export STAKEOUT_WRITER_MODEL=${STAKEOUT_WRITER_MODEL:-'~anthropic/claude-haiku-latest'}
export STAKEOUT_REPORT_MODEL=${STAKEOUT_REPORT_MODEL:-'~anthropic/claude-haiku-latest'}
N=${1:-plug-$(date -u +%Y%m%d-%H%M%S)}
mkdir -p runs/$N
CMD="apps/crew/node_modules/.bin/tsx apps/crew/src/index.ts night --target fixtures/sample --night $N --budget 1"
L=runs/$N/ledger.jsonl
echo "\$ date -u; stakeout night --target fixtures/sample --night $N --budget 1"; date -u
setsid bash -c "exec $CMD" 2>>runs/$N/stderr.log &
PID=$!
for w in $(seq 1 900); do kill -0 $PID 2>/dev/null || { echo "crew exited early"; exit 1; }; [ -f $L ] && [ "$(grep -c '"mutant_judged"' $L)" -ge 2 ] && tail -1 $L | grep -q mutant_started && grep -q "$(tail -1 $L | grep -oE '"mutantId":"[^"]+"' | cut -d'"' -f4).*writer attempt 1 started" runs/$N/night.log 2>/dev/null && break; sleep 1; done
sleep 4
echo; echo "######## $(date -u +%H:%M:%SZ) PULLING THE PLUG: kill -9 on the whole process group (crew, Omega, Tirion). No warning, no cleanup. ########"
kill -9 -- -$PID; sleep 2
echo "\$ tail -3 $L"; tail -3 $L | cut -c1-160
echo; echo "\$ date -u; stakeout night --target fixtures/sample --night $N --budget 1   # the same command again"; date -u
$CMD 2>>runs/$N/stderr.log
echo "\$ check the ledger: no finished mutant was finished twice"
python3 - "$L" <<'PY'
import json,sys,collections
ev=[json.loads(l) for l in open(sys.argv[1]) if l.strip()]
st=collections.Counter(e["mutantId"] for e in ev if e["type"]=="mutant_started")
done=[e["mutantId"] for e in ev if e["type"] in("mutant_judged","mutant_skipped")]
print("mutants finished:",len(done),"| finished more than once:",[m for m,c in collections.Counter(done).items() if c>1] or "none")
PY

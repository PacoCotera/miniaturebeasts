#!/bin/bash
# pairing-bot-rounds-1: B0 to B3 on today's engine, 200 seeds, the Loika frame; one process per round, results beside tools/lab-sim/
D=$(cd "$(dirname "$0")/.." && pwd)
LOG=${LOG:-/tmp/claude-1000/pbr1}
export ENGINE_REV=${ENGINE_REV:-origin/main}
for r in b0 b1 b2 b3; do
  node "$D/rounds/run.mjs" $r 200 "$D/results-pairing-bot-rounds-1-$r.json" L > "$LOG/$r.log" 2>&1 &
done
wait
echo done > "$LOG/all.done"

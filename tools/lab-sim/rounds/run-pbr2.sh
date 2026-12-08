#!/bin/bash
# pairing-bot-rounds-2: kin's price. One process per setting, the Loika frame, 200 seeds.
# Usage: run-pbr2.sh <round b1|b2|b3> <slope:partner> [<slope:partner> ...]   e.g. run-pbr2.sh b2 1.5:0 2:0 1:1
# Results: tools/lab-sim/runs-pbr2/<round>-s<slope>-p<partner>.json. Levers: rounds/lib.mjs LEVERS.
D=$(cd "$(dirname "$0")/.." && pwd)
R=$1; shift
mkdir -p "$D/runs-pbr2"
for sp in "$@"; do
  s=${sp%%:*}; p=${sp##*:}
  SLOPE=$s PARTNER=$p node "$D/rounds/run.mjs" "$R" 200 "$D/runs-pbr2/$R-s$s-p$p.json" L > "$D/runs-pbr2/$R-s$s-p$p.log" 2>&1 &
done
wait
echo done

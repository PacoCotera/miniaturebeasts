#!/usr/bin/env bash
# The full-loop pass with the stone family recorded (rewrite-pieces-2): for each label the first pass has recorded (bug-NN, loop-NN, owner-NN: the family and the line of its list of saves), the reference is
# played again with PIECES=1 (the walk no longer steps round a stone, a cup or a strike mark, the check button is pressed on the labels of the stone family too, and each press records the pieces of the place)
# and the rewrite plays the same presses; recordings and result lines go to .scratch/parity12p/ (git-ignored). Then parity/rerun-all-12.sh with P12=.scratch/parity12p plays the rewrite again on them,
# and parity/compare-12.mjs sets two such runs side by side. The counts of the first run, made when the modules answer nothing, are the "before" the three jobs of the stone family move.
# usage: parity/run-pieces-12.sh [<label> ...]      with no label: every label under .scratch/parity12/
here="$(cd "$(dirname "$0")/.." && pwd)"
export PIECES=1
export P12="$here/.scratch/parity12p"
if [ "$#" -eq 0 ]; then
  set -- $(ls "$here/.scratch/parity12/" | grep -E '^(bug|loop|owner)-[0-9]+\.json$' | sed 's/\.json$//')
fi
for label in "$@"; do
  family="${label%-*}"; n=$((10#${label##*-}))
  case "$family" in
    bug) list="$here/.scratch/bugsaves.txt" ;;
    loop) list="$here/.scratch/loopsaves.txt" ;;
    owner) list="$here/.scratch/owner-saves.txt" ;;
    *) continue ;;
  esac
  printf '%s %s\n' "$label" "$(sed -n "${n}p" "$list")"
done | xargs -P 4 -L 1 bash "$here/parity/run-one-12.sh" > "$P12.log" 2>&1
echo "done: $(ls "$P12"/*.line 2>/dev/null | wc -l) result lines in $P12"

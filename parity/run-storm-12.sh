#!/usr/bin/env bash
# The full-loop pass with the storm over him (rewrite-weather-strikes-2): for each label the first pass has recorded (bug-NN, loop-NN, owner-NN: the family and the line of its list of saves), the reference is played
# again with WEATHER=1 STORM_HERE=1 PIECES=1: before the first press the band stands over him (its west edge 2.4 columns west of his column, going east), no bank, no hit yet; each press records the weather, the pieces and the
# strikes (the plates, the stray, the two warned strikes, the pass's flag, the last hit, the hits). The rewrite plays the same presses; recordings and result lines go to .scratch/parity12s/ (git-ignored).
# usage: parity/run-storm-12.sh [<label> ...]      with no label: every label under .scratch/parity12/
here="$(cd "$(dirname "$0")/.." && pwd)"
export WEATHER=1
export STORM_HERE=1
export PIECES=1
export P12="$here/.scratch/parity12s"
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

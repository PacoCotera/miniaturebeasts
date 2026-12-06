#!/usr/bin/env bash
# The full-loop pass with the storm over him and one plate left (rewrite-weather-dark-2): as parity/run-storm-12.sh, and before the first press the Probe has one plate (ONE_PLATE=1), so the first strike that
# hits takes the last and the Probe goes dark. Each press also records the dark flag, what going dark cost, the skulls, the pods lying and the hold. The rewrite plays the same presses; recordings and result
# lines go to .scratch/parity12d/ (git-ignored).
# usage: parity/run-dark-12.sh [<label> ...]      with no label: every label under .scratch/parity12/
here="$(cd "$(dirname "$0")/.." && pwd)"
export WEATHER=1
export STORM_HERE=1
export PIECES=1
export ONE_PLATE=1
export P12="$here/.scratch/parity12d"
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

#!/usr/bin/env bash
# The full-loop pass with the weather left on (rewrite-weather-1): for each label the weather-off pass has recorded (bug-NN, loop-NN, owner-NN: the family and the line of its list of saves), the reference is played
# again with WEATHER=1 (its save's band and bank stay, each press records them) and the rewrite plays the same presses; recordings and result lines go to .scratch/parity12w/ (git-ignored).
# usage: parity/run-weather-12.sh [<label> ...]      with no label: every label under .scratch/parity12/
here="$(cd "$(dirname "$0")/.." && pwd)"
export WEATHER=1
export P12="$here/.scratch/parity12w"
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

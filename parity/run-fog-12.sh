#!/usr/bin/env bash
# The full-loop pass with the fog bank over him (rewrite-weather-fog-1): as parity/run-weather-12.sh, with FOG_HERE=1: before the first press the reference's bank is set over his cell, standing still, and the recording says so;
# the rewrite lays the same bank. Recordings and result lines go to .scratch/parity12g/ (git-ignored).
# usage: parity/run-fog-12.sh [<label> ...]      with no label: every label under .scratch/parity12/
here="$(cd "$(dirname "$0")/.." && pwd)"
export WEATHER=1
export FOG_HERE=1
export P12="${P12G:-$here/.scratch/parity12g}"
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

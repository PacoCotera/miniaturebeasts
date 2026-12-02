#!/usr/bin/env bash
# The full-loop pass with no plate left at the start (rewrite-weather-dark-2): as parity/run-storm-12.sh with NO_PLATE=1, so the Probe goes dark at the first press (the pods fall, the supplies are lost, what needs the Probe is refused). Result
# lines go to .scratch/parity12n/ (git-ignored). usage: parity/run-noplate-12.sh [<label> ...]
here="$(cd "$(dirname "$0")/.." && pwd)"
export WEATHER=1
export STORM_HERE=1
export PIECES=1
export NO_PLATE=1
export P12="$here/.scratch/parity12n"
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

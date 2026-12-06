#!/usr/bin/env bash
# Records the 83 replays again on the reference with HABIT=1 (each Loika's habit count and facing) into a folder, and plays the rewrite's side on them
# (rewrite-her-sleep-tell-1). The same save, press count (150) and rng seed (12) as parity/run-one-12.sh gives, so the walk is the same.
# usage: parity/record-habit-12.sh <folder> [<label> ...]
here="$(cd "$(dirname "$0")/.." && pwd)"
out="$1"; shift
mkdir -p "$out"
if [ "$#" -eq 0 ]; then
  set -- $(ls "$here/.scratch/parity12/" | grep -E '^(bug|loop|owner)-[0-9]+\.json$' | sed 's/\.json$//')
fi
export HABIT=1 REF_TREE="$here/.scratch/refx"
printf '%s\n' "$@" | xargs -P 4 -n 1 bash "$here/parity/record-habit-one.sh" "$out" > "$out/_log.txt" 2>&1
echo "done: $(ls "$out"/*.line | wc -l) result lines in $out"

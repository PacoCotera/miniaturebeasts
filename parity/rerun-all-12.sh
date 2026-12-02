#!/usr/bin/env bash
# Plays the rewrite's side again for every replay the reference has recorded under .scratch/parity12/ (or only the labels named), four at a time, into one directory (rewrite-d1-pods-1).
# usage: parity/rerun-all-12.sh <out dir> [<label> ...]      with no label: all of them (bug-NN, loop-NN, owner-NN)
here="$(cd "$(dirname "$0")/.." && pwd)"
out="$1"; shift
mkdir -p "$out"
node "$here/parity/land-line.mjs" || exit 1   # first line: the land version and the folder read
if [ "$#" -eq 0 ]; then
  set -- $(ls "${P12:-$here/.scratch/parity12}/" | grep -E '^(bug|loop|owner)-[0-9]+\.json$' | sed 's/\.json$//')
fi
printf '%s\n' "$@" | xargs -P 4 -n 1 bash "$here/parity/rerun-check-12.sh" "$out" > "$out/_log.txt" 2>&1
echo "done: $(ls "$out"/*.line | wc -l) result lines in $out"

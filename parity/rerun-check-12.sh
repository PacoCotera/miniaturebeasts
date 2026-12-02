#!/usr/bin/env bash
# Plays the rewrite's side of the full-loop pass again on recordings the reference already made (rewrite-d1-pods-1): for each label (bug-07, loop-12, owner-02: the family and the line of its list of saves),
# parity/check-core-12.mjs reads the old save and .scratch/parity12/<label>.json and writes the result line to the directory given. The recordings are the reference's and do not change; the converter and the
# rules are the ones in the tree, so a line written here is the pass as the tree stands now.
# usage: parity/rerun-check-12.sh <out dir> <label> [<label> ...]      prints one line a label: the label and the start of its result line
here="$(cd "$(dirname "$0")/.." && pwd)"
out="$1"; shift
mkdir -p "$out"
node "$here/parity/land-line.mjs" || exit 1   # first line: the land version and the folder read
for label in "$@"; do
  family="${label%-*}"; n=$((10#${label##*-}))
  case "$family" in
    bug) list="$here/.scratch/bugsaves.txt" ;;
    loop) list="$here/.scratch/loopsaves.txt" ;;
    owner) list="$here/.scratch/owner-saves.txt" ;;
    *) echo "$label unknown family"; continue ;;
  esac
  file=$(sed -n "${n}p" "$list")
  rec="${P12:-$here/.scratch/parity12}/$label.json"   # P12: the folder of the recordings (.scratch/parity12w for the weather's)
  if [ ! -f "$rec" ]; then echo "$label no recording"; continue; fi
  node "$here/parity/check-core-12.mjs" "$file" "$rec" > "$out/$label.line" 2> "$out/$label.err"
  if grep -q '^parity: the land of seed' "$out/$label.err"; then head -c 400 "$out/$label.err" >&2; exit 1; fi
  echo "$label $(head -c 100 "$out/$label.line")"
done

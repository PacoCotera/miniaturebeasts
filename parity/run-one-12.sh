#!/usr/bin/env bash
# One save through the full-loop pass (rewrite-parity-1): record presses on the reference from the save, play them on the rewrite from the same save, print the checker's one JSON line.
# The recording and the line are kept under .scratch/parity12/ (git-ignored: they hold positions of a game of his).
# usage: parity/run-one-12.sh <label> <save file> [presses] [rng seed]      prints one line: <label> then the checker's JSON, or a note when the save cannot be run
here="$(cd "$(dirname "$0")/.." && pwd)"
label="$1"; file="$2"; n="${3:-150}"; rng="${4:-12}"
export REF_TREE="${REF_TREE:-$here/.scratch/refx}"
dir="${P12:-$here/.scratch/parity12}"   # the folder of the recordings: .scratch/parity12w for a pass with WEATHER=1
mkdir -p "$dir"
rec="$dir/$label.json"
line="$dir/$label.line"
rm -f "$rec" "$line"
note=$(node "$here/parity/record-ref-12.mjs" "$file" "$n" "$rng" "$rec" 2>&1 | tail -1 | cut -c1-300)
if [ ! -f "$rec" ]; then echo "$label NOT RUN: $note"; exit 0; fi
node "$here/parity/check-core-12.mjs" "$file" "$rec" > "$line" 2> "$dir/$label.err"
echo "$label done: $(head -c 160 "$line")"

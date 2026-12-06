#!/usr/bin/env bash
# One label of parity/record-habit-12.sh: record on the reference with HABIT=1 (each Loika's habit count and facing), then play the rewrite's side on it.
# usage: parity/record-habit-one.sh <folder> <label>      (HABIT=1 and REF_TREE come from the caller)
here="$(cd "$(dirname "$0")/.." && pwd)"
out="$1"; label="$2"
family="${label%-*}"; n=$((10#${label##*-}))
case "$family" in
  bug) list="$here/.scratch/bugsaves.txt" ;;
  loop) list="$here/.scratch/loopsaves.txt" ;;
  owner) list="$here/.scratch/owner-saves.txt" ;;
esac
file=$(sed -n "${n}p" "$list")
node "$here/parity/record-ref-12.mjs" "$file" 150 12 "$out/$label.json" > /dev/null 2>&1
[ -f "$out/$label.json" ] && node "$here/parity/check-core-12.mjs" "$file" "$out/$label.json" > "$out/$label.line" 2> "$out/$label.err"
echo "$label"

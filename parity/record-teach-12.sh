#!/usr/bin/env bash
# Records the eight saves of the `teach` column again on the reference with TEACH=1 (one teachFill() after each press: parity/record-ref-12.mjs) into .scratch/parity12t, and plays the rewrite's side on them
# (rewrite-parity-teach-1). The same save, press count (150) and rng seed (12) as parity/run-one-12.sh gives, so the walk is the plain recording's. One at a time: a recording batch is heavy.
#   teach:eats spent: bug-53 loop-41 loop-49;  a pod is home: bug-04 bug-05;  first walk, flag not spent: bug-11 bug-21 bug-33
# usage: parity/record-teach-12.sh [<label> ...]      with no label: the eight
here="$(cd "$(dirname "$0")/.." && pwd)"
out="$here/.scratch/parity12t"
mkdir -p "$out"
if [ "$#" -eq 0 ]; then set -- bug-53 loop-41 loop-49 bug-04 bug-05 bug-11 bug-21 bug-33; fi
export TEACH=1 REF_TREE="$here/.scratch/refx"
for label in "$@"; do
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
done

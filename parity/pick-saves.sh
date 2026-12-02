#!/usr/bin/env bash
# Picks from a list of saves those a survey (parity/survey-saves.mjs) found on foot ("patch") on the seeds named: prints their paths, one a line.
# usage: parity/pick-saves.sh <list file> <seed|all> [<seed> ...]      e.g. parity/pick-saves.sh .scratch/bugsaves.txt 20 24 6 36 45
here="$(cd "$(dirname "$0")/.." && pwd)"
list="$1"; shift
node "$here/parity/survey-saves.mjs" "$list" | awk -F'\t' -v seeds=" $* " 'NF >= 6 && $3 == "patch" && (index(seeds, " all ") > 0 || index(seeds, " " $2 " ") > 0) { print $1 }' | while read -r i; do
  sed -n "$((i + 1))p" "$list"
done

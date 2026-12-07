#!/bin/sh
# Prints "full" when the change since <base> touches a path of tools/gate-paths.txt, else "lean". With no readable base it prints "full".
# usage: tools/gate-paths.sh <base commit or ref>
t=$(dirname "$0")
base="$1"
if [ -z "$base" ] || ! git -C "$t" rev-parse --verify --quiet "$base^{commit}" > /dev/null; then echo full; exit 0; fi
changed=$(git -C "$t" diff --name-only "$base" HEAD)
if [ -z "$changed" ]; then echo full; exit 0; fi   # no change to measure: run everything
prefixes=$(grep -v '^#' "$t/gate-paths.txt" | awk 'NF { print $1 }')
for f in $changed; do
  for p in $prefixes; do
    case "$f" in "$p"*) echo full; exit 0 ;; esac
  done
done
echo lean

#!/bin/sh
# Prints the groups of differing pixels of every still pair of a folder written by parity/shoot-pieces.mjs: sh parity/diff-pieces-all.sh <folder>
d="$1"
here=$(dirname "$0")
for r in "$d"/ref-*.png; do
  n=$(basename "$r" | sed 's/^ref-//; s/\.png$//')
  echo "== $n"
  python3 "$here/diff-pieces-boxes.py" "$r" "$d/rw-$n.png" | grep -v '^shift'
done

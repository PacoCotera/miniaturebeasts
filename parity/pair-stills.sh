#!/bin/bash
# Lays each rewrite still beside the reference's of the same name (the rewrite on the left, the reference on the right, 450 x 600 each).
# usage: bash parity/pair-stills.sh <stills folder from play-menu-wait.mjs> <out folder> <name> [name ...]
# A name is the part after "rewrite-" / "reference-" in the file names (menu, ripple-110, wipe-100 ...).
set -e
from="$1"; out="$2"; shift 2
mkdir -p "$out"
for name in "$@"; do
  convert "$from/rewrite-$name.png" "$from/reference-$name.png" +append "$out/pair-$name.png"
done
echo "paired $# stills in $out"

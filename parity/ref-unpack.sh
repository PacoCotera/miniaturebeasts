#!/bin/bash
# Unpacks the pinned reference game (the JS game, commit f901589fb) into a scratch folder, read-only use: the game repo is never changed.
# usage: bash parity/ref-unpack.sh [target]      (default: .scratch/refx beside this repo's root)
set -e
GAME="$(cd "$(dirname "$0")/.." && pwd)"   # the old game is this repo's own history (tag js-final)
PIN=f901589fb
HERE="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${1:-$HERE/.scratch/refx}"
mkdir -p "$OUT"
git -C "$GAME" archive "$PIN" --format=tar prototypes/exploration prototypes/places prototypes/core prototypes/ui prototypes/play prototypes/species prototypes/station prototypes/genome-stamp prototypes/genome-ring art/places art/companion-48 art/day-dial | tar -x -C "$OUT"
npm ci --offline --ignore-scripts --no-audit --no-fund --prefix "$OUT/prototypes/exploration"
echo "reference $PIN unpacked in $OUT"

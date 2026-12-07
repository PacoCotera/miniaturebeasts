#!/bin/bash
# Lays out the pin's own play page (prototypes/play: the Companion and the Station in one page) so a browser can run it from a plain static server: the folders ref-unpack.sh unpacked
# (linked, never changed), the pin's caddy/ folder (the page's dock-screen face; read from the game repo with git archive, the game repo is not changed), the Station's face and
# p-queue from the staged tree (tools/stage-station.sh). The copy of the play page's storage keys is NOT renamed: this is the reference, it runs as the live page does, on a localhost
# origin of its own.
# usage: bash parity/ref-play-tree.sh [target]      (default: .scratch/refplay beside this repo's root; prints the folder to serve; the page is /prototypes/play/index.html there)
set -e
GAME="$(cd "$(dirname "$0")/.." && pwd)"   # the old game is this repo's own history (tag js-final)
PIN=f901589fb
HERE="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${1:-$HERE/.scratch/refplay}"
REF="$HERE/.scratch/refx/prototypes"
STAGE="$HERE/.scratch/station-stage/station-ref/prototypes"
[ -d "$REF/play" ] || { echo "ref-play-tree: run parity/ref-unpack.sh first" >&2; exit 2; }
[ -d "$STAGE/face" ] || { echo "ref-play-tree: run tools/stage-station.sh first (the face and p-queue come from it)" >&2; exit 2; }
rm -rf "$OUT"
mkdir -p "$OUT/prototypes"
for d in exploration places core ui play species station genome-stamp genome-ring; do ln -s "$REF/$d" "$OUT/prototypes/$d"; done
ln -s "$REF/../art" "$OUT/art"   # the Companion reads /art/places/... from the site's root
ln -s "$STAGE/face" "$OUT/prototypes/face"
ln -s "$STAGE/node_modules" "$OUT/prototypes/node_modules"
git -C "$GAME" archive "$PIN" --format=tar prototypes/caddy | tar -x -C "$OUT" --exclude='tests' --exclude='node_modules'
echo "$OUT"

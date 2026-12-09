#!/usr/bin/env bash
# Stages the Station as a tree the page serves beside itself: station/ of this tree, the built face. p-queue is station/node_modules (the Station's import map points at prototypes/node_modules).
# The Station's stored keys are spelled mbrw- and its Caddy path points at nothing in the tree itself, so on a shared hostname it never meets another game's saves.
#   usage: tools/stage-station.sh [out-folder]     (default .scratch/station-stage; prints the folder that holds prototypes/)
# The face (face.mjs, face.wasm, metrics.json) is the one tools/build-station-face.sh kept in tools/station-face/.
set -euo pipefail

here="$(cd "$(dirname "$0")/.." && pwd)"
keep="$here/tools/station-face"
out="${1:-$here/.scratch/station-stage}"
tree="$out/station-ref"
p="$tree/prototypes"

for f in face.mjs face.wasm metrics.json; do
  [ -f "$keep/$f" ] || { echo "stage-station: $keep/$f is missing: run tools/build-station-face.sh once" >&2; exit 2; }
done

rm -rf "$out"
mkdir -p "$p/face/dist"

# 1. the Station's folders, with p-queue (station/node_modules); the face's source and the unit tests are not part of serving it
rsync -a --exclude=/face --exclude=/station/tests "$here/station/" "$p/"

# 1b. the game's src/ and baked/ the Station imports (station/station/src/map-pane.mjs: ../../../src, ../../../baked), beside prototypes/ as they sit beside station/ in the repository; the same cut as tools/stage-web.sh
rsync -a --exclude '*.test.mjs' --exclude 'index.html' --exclude '/land' "$here/src/" "$tree/src/"
rsync -a --exclude '/land' --exclude '/tiles' --exclude '/*-art.json' "$here/baked/" "$tree/baked/"

# 2. the face
cp "$keep/face.mjs" "$keep/face.wasm" "$keep/metrics.json" "$p/face/dist/"

echo "stage-station: tree $(du -sh "$tree" | cut -f1), $(find "$tree" -type f | wc -l) files" >&2
echo "$tree"

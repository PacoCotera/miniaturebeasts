#!/usr/bin/env bash
# Stages the Station as a tree the page serves beside itself: station/ of this tree, the built face, and p-queue (the Station's import map points at prototypes/node_modules).
# The Station's stored keys are spelled mbrw- and its Caddy path points at nothing in the tree itself, so on a shared hostname it never meets another game's saves.
#   usage: tools/stage-station.sh [out-folder]     (default .scratch/station-stage; prints the folder that holds prototypes/)
# The face (face.mjs, face.wasm, metrics.json) is the one tools/build-station-face.sh kept in tools/station-face/.
set -euo pipefail

here="$(cd "$(dirname "$0")/.." && pwd)"
keep="$here/tools/station-face"
out="${1:-$here/.scratch/station-stage}"
tree="$out/station-ref"
p="$tree/prototypes"
work="${TMPDIR:-/tmp}/station-stage-work-$(basename "$out")"   # one a stage folder, so two stagers at once do not share it

for f in face.mjs face.wasm metrics.json; do
  [ -f "$keep/$f" ] || { echo "stage-station: $keep/$f is missing: run tools/build-station-face.sh once" >&2; exit 2; }
done

rm -rf "$out" "$work"
mkdir -p "$p/face/dist" "$p/node_modules" "$work/pq"

# 1. the Station's folders; the face's source and the unit tests are not part of serving it
rsync -a --exclude=/face --exclude=/station/tests "$here/station/" "$p/"

# 2. p-queue, from the lock file of the tag js-final, offline
git -C "$here" archive js-final --format=tar prototypes/package.json prototypes/package-lock.json | tar -x -C "$work/pq"
npm ci --offline --ignore-scripts --omit=dev --no-audit --no-fund --prefix "$work/pq/prototypes" >/dev/null
cp -r "$work/pq/prototypes/node_modules/p-queue" "$p/node_modules/p-queue"

# 3. the face
cp "$keep/face.mjs" "$keep/face.wasm" "$keep/metrics.json" "$p/face/dist/"

echo "stage-station: tree $(du -sh "$tree" | cut -f1), $(find "$tree" -type f | wc -l) files" >&2
echo "$tree"

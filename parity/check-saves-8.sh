#!/usr/bin/env bash
# Step 8's parity on his three saves (178, 180 and the #182 report's): for each, record N presses on the reference started from the save, play them on the rewrite started from the same save,
# and again with the game written to bytes and read back before every press. Replays go under .scratch/replays8 (git-ignored): they hold positions and counts of his games.
# usage: parity/check-saves-8.sh [presses] [rng seed]        needs the reference tree (REF_TREE, default .scratch/refx of the main tree)
set -u
here="$(cd "$(dirname "$0")/.." && pwd)"
pack="${MB_SAVES:-/home/mb/mb/miniaturebeasts-internal/handover-pack-1/saves}"
n="${1:-50}"
rng="${2:-7}"
export REF_TREE="${REF_TREE:-/home/mb/mb/miniaturebeasts-rewrite/.scratch/refx}"
mkdir -p "$here/.scratch/replays8"
status=0
for name in 178 180 182; do
  case "$name" in
    178|180) file="$pack/owner-178-180/$name.save" ;;
    182) file="$pack/bug-reports/mx1twvmu29a598/replay.save" ;;
  esac
  out="$here/.scratch/replays8/$name-$n-$rng.json"
  echo "== save $name"
  node "$here/parity/record-ref-8.mjs" "$file" "$n" "$rng" "$out" || status=1
  node "$here/parity/check-core-8.mjs" "$file" "$out" || status=1
  RELOAD=1 node "$here/parity/check-core-8.mjs" "$file" "$out" || status=1
done
exit $status

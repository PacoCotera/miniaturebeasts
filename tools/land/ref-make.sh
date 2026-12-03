#!/bin/bash
# Makes the patched reference copy the land checkers read (docs/land-maker-port.md rule 7): the reference game (commit f901589fb) unpacked into <dir>, then every export and tap the checkers' heads name.
# Idempotent: a copy that already has them is left alone. Writes only inside <dir>; refuses a path under .scratch (that tree is shared by every worktree).
# usage: bash tools/land/ref-make.sh <dir>        then LAND_REF=<dir> node tools/land/check-<name>.mjs
set -eu
HERE="$(cd "$(dirname "$0")/../.." && pwd)"
DIR="${1:-}"
if [ -z "$DIR" ] || [[ "$DIR" == *.scratch* ]]; then
  echo "usage: bash tools/land/ref-make.sh <dir> (never a path under .scratch)" >&2
  exit 2
fi
GEN7="$DIR/prototypes/exploration/src/gen7"

# The marks of a finished copy: the levels taps (two helper scripts), the realm and region taps, the place export.
made() {
  [ -f "$GEN7/levels.mjs" ] && grep -q "LAND_TAP('stageBits'" "$GEN7/levels.mjs" && grep -q "LAND_TAP('landPipeline'" "$GEN7/levels.mjs" \
    && grep -q "LAND_TAP('spineRanges'" "$GEN7/shape.mjs" && grep -q "LAND_TAP('regionAt'" "$GEN7/region.mjs" \
    && grep -q "LAND_TAP('realmRoads'" "$GEN7/roads.mjs" && grep -q "LAND_TAP('realmFeatures'" "$GEN7/features.mjs" \
    && grep -q '^export { landOf };' "$GEN7/place.mjs"
}

if made; then
  echo "ref-make: $DIR already made"
  exit 0
fi
if [ ! -f "$GEN7/levels.mjs" ]; then bash "$HERE/parity/ref-unpack.sh" "$DIR"; fi
node "$HERE/tools/land/check-levels-1-ref.mjs" "$DIR"
node "$HERE/tools/land/check-levels-2-ref.mjs" "$DIR"
node "$HERE/tools/land/ref-taps.mjs" "$DIR"
if ! made; then
  echo "ref-make: $DIR still lacks a tap or an export after the edits" >&2
  exit 1
fi
echo "ref-make: $DIR made"

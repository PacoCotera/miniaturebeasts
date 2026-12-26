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

# The marks of a finished copy: the levels taps (two helper scripts), the realm and region taps, the place export, the window and stream taps (terrain-1, passes, passes-2), the stage marks (terrain-2, terrain-3).
made() {
  [ -f "$GEN7/levels.mjs" ] && grep -q "LAND_TAP('stageBits'" "$GEN7/levels.mjs" && grep -q "LAND_TAP('landPipeline'" "$GEN7/levels.mjs" \
    && grep -q "LAND_TAP('spineRanges'" "$GEN7/shape.mjs" && grep -q "LAND_TAP('regionAt'" "$GEN7/region.mjs" \
    && grep -q "LAND_TAP('realmRoads'" "$GEN7/roads.mjs" && grep -q "LAND_TAP('realmFeatures'" "$GEN7/features.mjs" \
    && grep -q '^export { landOf };' "$GEN7/place.mjs" \
    && grep -q "LAND_TAP('cutThicketGaps:ret'" "$GEN7/place.mjs" && grep -q "LAND_TAP('bridgeList'" "$GEN7/streams.mjs" \
    && grep -q "LAND_TAP('mark', 'topsOf'" "$GEN7/place.mjs" && grep -q "LAND_TAP('mark', 'gap rounds'" "$GEN7/place.mjs" \
    && grep -q "open two (the port)" "$DIR/prototypes/exploration/src/logic/regions.mjs"
}

if made; then
  echo "ref-make: $DIR already made"
  exit 0
fi
if [ ! -f "$GEN7/levels.mjs" ]; then bash "$HERE/parity/ref-unpack.sh" "$DIR"; fi
# The land is the reference's pin with the owner-bug-161 road change on top (rewrite-roads-carry-1): the net of #831, #832 and #842 to #845 on place.mjs and roads.mjs.
if ! grep -q "trimEnds" "$GEN7/roads.mjs"; then patch -d "$DIR" -p1 < "$HERE/tools/land/ref-roads-161.patch" > /dev/null; fi
# The port's own rule for the slots beside the Meadows (the Hills and the Tallwood): tools/land/ref-open-two.mjs.
node "$HERE/tools/land/ref-open-two.mjs" "$DIR"
node "$HERE/tools/land/check-levels-1-ref.mjs" "$DIR"
node "$HERE/tools/land/check-levels-2-ref.mjs" "$DIR"
node "$HERE/tools/land/ref-taps.mjs" "$DIR"
node "$HERE/tools/land/ref-taps-window.mjs" "$DIR"
# terrain-3's taps file lays terrain-2's first, then its own.
LAND_REF="$DIR" node "$HERE/tools/land/check-terrain-3-taps.mjs"
if ! made; then
  echo "ref-make: $DIR still lacks a tap or an export after the edits" >&2
  exit 1
fi
echo "ref-make: $DIR made"

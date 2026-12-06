#!/bin/bash
# Plays the step 9e replays on the rewrite's page (with the staged Station beside it) and compares them with the reference's recordings (parity/record-all-9e.sh made them).
# usage: bash parity/check-all-9e.sh [stills-folder]
HERE="$(cd "$(dirname "$0")/.." && pwd)"
S="${1:+--stills $1}"
node "$HERE/parity/play-9e.mjs" "$HERE/parity/replays/dock-s1-c196-loop.json" $S
node "$HERE/parity/play-9e.mjs" "$HERE/parity/replays/dock-s1-c196-hatch.json" $S

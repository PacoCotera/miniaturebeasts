#!/bin/bash
# Records the step 9e replays on the pin's play page, one after the other: the loop (dock-s1-c196-loop.json) and the second replay, hatch and carry (dock-s1-c196-hatch.json).
# usage: bash parity/record-all-9e.sh      (needs .scratch/refx, tools/stage-station.sh's tree and parity/ref-play-tree.sh's: see the header of record-ref-9e.mjs)
set -e
HERE="$(cd "$(dirname "$0")/.." && pwd)"
node "$HERE/parity/record-ref-9e.mjs" "$HERE/parity/replays/dock-s1-c196-loop.json"
node "$HERE/parity/record-ref-9e.mjs" "$HERE/parity/replays/dock-s1-c196-hatch.json" --hatch

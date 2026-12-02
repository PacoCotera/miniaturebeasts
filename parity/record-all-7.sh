#!/usr/bin/env bash
# Records the step 7 replays on the reference (needs the unpacked pinned reference: bash parity/ref-unpack.sh) and writes them to parity/replays. Seed 1, set out from cell 196; the rewrite holds cells 195, 196, 197
# and 211 (211 lies south of 195; a slab with a pod under it stands there). No night passes in any of them: the night is step 6's.
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
cd "$here"
R=parity/replays
CH=195,196,197,211
rec() { name="$1"; shift; node parity/record-ref-7.mjs 1 196 "$1" $CH "$R/end-s1-c196-$name.json" "${2:-}" > /dev/null; }
# a played expedition: into 196, across to 195 and 211, a slab pushed and its pod taken, back to the start; Energy, Data, Essence and two tufts put in the hold; the crate sealed
rec journey confirm,edge:left,edge:down,slab:s0,confirm,edge:up,edge:right e=3,d=1,s=2,samples=2
rec journey-pod confirm,edge:left,edge:down,slab:s0,confirm,edge:up,edge:right
rec journey-out confirm,edge:right,edge:left e=1,d=2
# the other things End does: an empty hold, nothing explored (with and without finds in the hold), a full Bay, a second crate
rec empty confirm
rec nothing ""
rec nothing-finds "" e=2,s=1,samples=1
rec full confirm bay=3,e=2
rec full-pods confirm,edge:left,edge:down,slab:s0,confirm,edge:up,edge:right bay=3
rec second confirm bay=1,d=2
rec second-pods confirm,edge:left,edge:down,slab:s0,confirm,edge:up,edge:right bay=2,s=1
# a second expedition in the same morning, ended at once: its crate is the day's second end (step 9a)
rec twice confirm again=1
# End pressed away from the start: in a place (the way back is said) and on the reach view (the cells away)
rec away-195 confirm,edge:left
rec away-197 confirm,edge:right
rec away-211 confirm,edge:left,edge:down
rec away-map-197 right
rec away-map-195 left

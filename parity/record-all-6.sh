#!/usr/bin/env bash
# Records the step 6 replays on the reference (pinned commit, unpacked by ref-unpack.sh; REF_TREE names the tree). Each is a fed day and its night in one place of seed 1, the realm's Loika list whole and only the named Loikas in the place.
# program words: pick (fruit from the nearest bush), feed:<id>, wait:<spent> (light passes by creeping to and fro), takeup:<id> (her pod into the case), dawn:<presses> (through the turn and that many presses on).
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
R="$here/parity/replays"
export STIR=off
rec() { node "$here/parity/record-ref-6.mjs" "$@"; }
rec 1 196 94    "pick+feed:94+wait:555+takeup:94+dawn:40"                              "$R/night-s1-c196-takeup.json" 440
rec 1 196 94    "pick+feed:94+wait:555+dawn:80"                                        "$R/night-s1-c196-leave.json" 440
rec 1 196 93,94 "pick+feed:94+pick+feed:93+wait:555+dawn:60"                           "$R/night-s1-c196-two.json" 380
rec 1 196 93,94 "pick+feed:94+pick+feed:93+wait:555+takeup:94+takeup:93+dawn:30"       "$R/night-s1-c196-second.json" 380
rec 1 29  9     "pick+feed:9+wait:555+takeup:9+dawn:50"                                "$R/night-s1-c29-takeup.json" 400

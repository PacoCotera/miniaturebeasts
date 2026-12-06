#!/usr/bin/env bash
# Records the step 7 replays that end a night's expedition on the reference (step 6's recorder with the `end` word): a Loika fed from the hand sleeps in her pod, is taken up into the case, and the expedition is
# ended where it began. The BAY variable seals that many crates beforehand. Needs the unpacked pinned reference (bash parity/ref-unpack.sh).
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
cd "$here"
R=parity/replays
export STIR=off
rec() { node parity/record-ref-6.mjs "$@" > /dev/null; }
# her pod rides in the case: the crate is sealed asleep (the preview names her), she goes home
rec 1 196 94 "pick+feed:94+wait:555+takeup:94+end" "$R/end-night-s1-c196-takeup.json" 440
rec 1 196 94 "pick+feed:94+wait:555+takeup:94+end:2:1:1" "$R/end-night-s1-c196-takeup-supplies.json" 440
# a second crate beside the first
BAY=1 rec 1 196 94 "pick+feed:94+wait:555+takeup:94+end:0:2:0" "$R/end-night-s1-c196-second.json" 440
# the Bay is full: she is set on the ground beside him and wakes there at first light
BAY=3 rec 1 196 94 "pick+feed:94+wait:555+takeup:94+end:1:0:0" "$R/end-night-s1-c196-full.json" 440
# her pod lies on the ground (left asleep): the crate holds the supplies only
rec 1 196 94 "pick+feed:94+wait:555+end:1:0:0" "$R/end-night-s1-c196-left.json" 440
# the same in the other place
rec 1 29 9 "pick+feed:9+wait:555+takeup:9+end:1:1:0" "$R/end-night-s1-c29-takeup.json" 400

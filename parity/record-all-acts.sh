#!/usr/bin/env bash
# Records the check button's idle-act replays on the reference (needs the unpacked pinned reference: bash parity/ref-unpack.sh) and writes them to parity/replays. Seed 1 (the baked places are seed 1's),
# set out from cell 196; the rewrite holds cells 195, 196 and 197 here. Random keys include the check button and pods laid on the page (record-ref-acts.mjs); check them with parity/check-core-3.mjs.
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
cd "$here"
R=parity/replays
CH=195,196,197
node parity/record-ref-acts.mjs 1 196 random:150:5 $CH "$R/acts-s1-c196-random-a.json" > /dev/null
node parity/record-ref-acts.mjs 1 196 random:150:11 $CH "$R/acts-s1-c196-random-b.json" > /dev/null
node parity/record-ref-acts.mjs 1 196 random:250:23 $CH "$R/acts-s1-c196-random-c.json" > /dev/null
node parity/record-ref-acts.mjs 1 196 random:200:41 $CH "$R/acts-s1-c196-random-d.json" > /dev/null

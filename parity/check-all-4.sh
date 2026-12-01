#!/usr/bin/env bash
# Plays every step 4 replay on the rewrite's core and compares it with the reference's recording (parity/check-core-4.mjs), and the satchel's stacks against the reference's own (needs REF_TREE).
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
cd "$here"
R=parity/replays
node parity/check-core-4.mjs baked/places/g7-40-52.json $R/slab-s1-c200-mat.json $R/slab-s1-c200-mat-s19.json $R/slab-s1-c200-mat-s20.json $R/slab-s1-c200-calls.json $R/slab-s1-c200-random.json
node parity/check-core-4.mjs baked/places/g7-35-53.json $R/slab-s1-c211-pod.json $R/slab-s1-c211-calls.json $R/slab-s1-c211-random.json
node parity/check-core-4.mjs baked/places/g7-35-50.json $R/slab-s1-c163-find.json $R/slab-s1-c163-find-d20.json $R/slab-s1-c163-calls.json $R/slab-s1-c163-random.json
node parity/check-stacks.mjs

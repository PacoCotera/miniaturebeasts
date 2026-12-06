#!/usr/bin/env bash
# Plays the step 7 replays that end a night's expedition on the rewrite's core (parity/check-core-6.mjs, which then runs the end of the walk against the reference's). Record them first with parity/record-night-7.sh.
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
cd "$here"
R=parity/replays
export ALL=1
node parity/check-core-6.mjs baked/places/g7-36-52.json $R/end-night-s1-c196-takeup.json $R/end-night-s1-c196-takeup-supplies.json $R/end-night-s1-c196-second.json $R/end-night-s1-c196-full.json $R/end-night-s1-c196-left.json
node parity/check-core-6.mjs baked/places/g7-45-41.json $R/end-night-s1-c29-takeup.json

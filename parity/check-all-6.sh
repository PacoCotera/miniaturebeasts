#!/usr/bin/env bash
# Plays every step 6 replay on the rewrite's core and compares it with the reference's recording (parity/check-core-6.mjs).
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
cd "$here"
R=parity/replays
node parity/check-core-6.mjs baked/places/g7-36-52.json $R/night-s1-c196-takeup.json $R/night-s1-c196-leave.json $R/night-s1-c196-two.json $R/night-s1-c196-second.json
node parity/check-core-6.mjs baked/places/g7-45-41.json $R/night-s1-c29-takeup.json

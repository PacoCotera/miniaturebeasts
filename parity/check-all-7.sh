#!/usr/bin/env bash
# Plays every step 7 replay on the rewrite's core and compares it with the reference's recording (parity/check-core-7.mjs). Record them first with parity/record-all-7.sh.
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
cd "$here"
ALL=1 node parity/check-core-7.mjs parity/replays/end-s1-c196-*.json

#!/usr/bin/env bash
# The Station's built face is the one its source gives: the stamp written at the build equals the stamp of station/face and vendor/lvgl now.
# A face change committed without its rebuilt face.wasm fails here; the fix is tools/build-station-face.sh.
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
want="$(cat "$here/tools/station-face/source.stamp")"
got="$(bash "$here/tools/station-face-stamp.sh")"
if [ "$want" != "$got" ]; then
  echo "check-station-face: station/face or vendor/lvgl changed since the face was built (stamp $want, source now $got): run tools/build-station-face.sh" >&2
  exit 1
fi
echo "check-station-face: the built face is the one station/face and vendor/lvgl give ($got)"

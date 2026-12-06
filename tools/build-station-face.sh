#!/usr/bin/env bash
# Builds the Station's face once, from the pin's own source (the game repo is only read, through git archive), and keeps the three files the Station loads in tools/station-face/:
# face.mjs and face.wasm (the WebAssembly face) and metrics.json (the compiled fonts' advances, which the Station's bottom lines are measured with).
# Later jobs run tools/stage-station.sh and need no toolchain; run this one again only if the pin moves.
#   usage: tools/build-station-face.sh      (EMSDK defaults to /home/mb/emsdk, the pinned 4.0.23)
set -euo pipefail

here="$(cd "$(dirname "$0")/.." && pwd)"
GAME=/home/mb/mb/miniaturebeasts
PIN=f901589fb
EMSDK="${EMSDK:-/home/mb/emsdk}"
keep="$here/tools/station-face"
work="${TMPDIR:-/tmp}/station-face-build"

if [ ! -f "$EMSDK/emsdk_env.sh" ]; then echo "build-station-face: no emsdk at $EMSDK (set EMSDK)" >&2; exit 2; fi
export PATH="$EMSDK/upstream/emscripten:$PATH" EM_CONFIG="$EMSDK/.emscripten"

rm -rf "$work"
mkdir -p "$work/src" "$work/wasm" "$work/native" "$keep"
git -C "$GAME" archive "$PIN" --format=tar prototypes/face prototypes/ui v1/native/vendor/lvgl | tar -x -C "$work/src"
face="$work/src/prototypes/face"

log="$work/build.log"
run() { "$@" >>"$log" 2>&1 || { tail -40 "$log" >&2; echo "build-station-face: failed: $*" >&2; exit 1; }; }

run emcmake cmake -S "$face" -B "$work/wasm" -G Ninja -DCMAKE_BUILD_TYPE=Release -DCMAKE_C_FLAGS="-O2"
run cmake --build "$work/wasm" --target face_wasm
cp "$work/wasm/wasm/face.mjs" "$work/wasm/wasm/face.wasm" "$keep/"

run cmake -S "$face" -B "$work/native" -G Ninja -DCMAKE_BUILD_TYPE=Release -DCMAKE_C_FLAGS="-O2"
run cmake --build "$work/native" --target face_metrics
"$work/native/face_metrics" "$keep/metrics.json"

printf 'face.wasm %d bytes   face.mjs %d bytes   metrics.json %d bytes   (pin %s)\n' "$(stat -c %s "$keep/face.wasm")" "$(stat -c %s "$keep/face.mjs")" "$(stat -c %s "$keep/metrics.json")" "$PIN"

#!/usr/bin/env bash
# Builds the spike: the WebAssembly module (web/dist/) and the native program that proves the C twin.
# usage: build.sh [16|32]      the colour depth; 16 is the default and the Companion's panel
# Needs: the Emscripten SDK 4.0.23 (EMSDK, default /home/mb/emsdk), cmake, ninja, gcc, node, python3 with Pillow.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
root="$(dirname "$here")"
depth="${1:-16}"
bld="${BLD:-$root/.scratch/build}/d$depth"
gen="$bld/gen"
out="$here/web/dist"
[[ "$depth" == 16 ]] || out="$here/web/dist$depth"
EMSDK="${EMSDK:-/home/mb/emsdk}"
export PATH="$EMSDK/upstream/emscripten:$PATH" EM_CONFIG="$EMSDK/.emscripten"
command -v emcc >/dev/null || { echo "emcc not found: set EMSDK to the Emscripten SDK" >&2; exit 2; }
mkdir -p "$gen" "$out"
log="$bld/build.log"
run() { "$@" >"$log" 2>&1 || { tail -40 "$log" >&2; echo "build failed: $*" >&2; exit 1; }; }

node "$here/tools/gen.mjs" "$gen"
python3 "$here/tools/bake_image.py" "$here/assets/loika-curl-loika-s01-idle-right-plain-curl-0.png" loika_curl "$gen/assets_gen.c"

# the constants, printed from LVGL's own headers
run gcc -std=c17 -DLV_CONF_INCLUDE_SIMPLE -DSPIKE_DEPTH="$depth" -I"$here" -I"$here/src" -I"$root/vendor/lvgl" "$gen/gen_consts.c" -o "$gen/gen_consts"
"$gen/gen_consts" > "$here/web/gen/consts.mjs"

run emcmake cmake -S "$here" -B "$bld/wasm" -G Ninja -DCMAKE_BUILD_TYPE=Release -DCMAKE_C_FLAGS="-O2" -DSPIKE_DEPTH="$depth" -DSPIKE_GEN="$gen"
run cmake --build "$bld/wasm" --target spike_wasm
cp "$bld/wasm/lvgl.mjs" "$bld/wasm/lvgl.wasm" "$out/"

run cmake -S "$here" -B "$bld/native" -G Ninja -DCMAKE_BUILD_TYPE=Release -DCMAKE_C_FLAGS="-O2" -DSPIKE_DEPTH="$depth" -DSPIKE_GEN="$gen"
run cmake --build "$bld/native" --target spike_native
"$bld/native/spike_native" "$bld/native.ppm" > "$out/native.json"

printf 'depth %s   lvgl.wasm %d bytes (%d gzipped)   lvgl.mjs %d bytes\n' "$depth" "$(stat -c %s "$out/lvgl.wasm")" "$(gzip -9 -c "$out/lvgl.wasm" | wc -c)" "$(stat -c %s "$out/lvgl.mjs")"
printf 'native: %s\n' "$(cat "$out/native.json")"

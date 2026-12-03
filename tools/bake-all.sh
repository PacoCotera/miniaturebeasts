#!/usr/bin/env bash
# Bakes every cell of every seed a new game can start on (src/data/sets.mjs SET_SEEDS, the reference's playtest list) into baked/land/<version>/seeds/<seed>/, N seeds side by side, then writes the
# summary baked/land-summary.json (each place's format 2 file first: tools/place-pack.mjs --land; the stones of each seed: tools/bake-stones.mjs, then each seed's map: tools/bake-map.mjs). usage: tools/bake-all.sh <reference tree> [parallel jobs]      (default 10; the reference tree is parity/ref-unpack.sh's .scratch/refx)
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
ref="${1:?reference tree}"
jobs="${2:-10}"
version="$(node -e "import('$here/src/data/sets.mjs').then((m) => console.log(m.SET_LAND_VERSION))")"
seeds="$(node -e "import('$here/src/data/sets.mjs').then((m) => console.log(m.SET_SEEDS.join(' ')))")"
out="$here/baked/land/$version/seeds"
mkdir -p "$out"
printf '%s\n' $seeds | xargs -P "$jobs" -I{} sh -c "node '$here/tools/bake-all.mjs' --ref '$ref' --seed {} --out '$out/{}' > '$out/{}.log' 2>&1 || echo 'seed {} failed' >&2"
node "$here/tools/place-pack.mjs" --land
node "$here/tools/bake-stones.mjs"
node "$here/tools/bake-map.mjs"
node "$here/tools/land-summary.mjs"

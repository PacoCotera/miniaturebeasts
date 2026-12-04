#!/usr/bin/env bash
# Bakes every cell of every seed a new game can start on (src/data/sets.mjs SET_SEEDS, the reference's playtest list) by the land maker's port into baked/land/<version>/seeds/<seed>/, N seeds
# side by side, then writes the summary baked/land-summary.json (each seed's places, realm.json and creatures.json: tools/bake-all.mjs; each seed's roam.json: tools/bake-roam.mjs; each place's
# format 2 file first: tools/place-pack.mjs --land; the stones of each seed: tools/bake-stones.mjs, then the four packs of each seed's JSON: tools/seed-pack.mjs --land; each seed's map: tools/bake-map.mjs).
# The reference's tree (parity/ref-unpack.sh) is needed for four answers of the seed's page files that the port does not make yet (tools/bake-page-ref.mjs); nothing else of the bake reads it.
# usage: tools/bake-all.sh <reference tree> [parallel jobs]      (default 10; each seed's process peaks near 300 MB)
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
ref="${1:?reference tree (parity/ref-unpack.sh)}"
jobs="${2:-10}"
version="$(node -e "import('$here/src/data/sets.mjs').then((m) => console.log(m.SET_LAND_VERSION))")"
seeds="$(node -e "import('$here/src/data/sets.mjs').then((m) => console.log(m.SET_SEEDS.join(' ')))")"
out="$here/baked/land/$version/seeds"
mkdir -p "$out"
printf '%s\n' $seeds | xargs -P "$jobs" -I{} sh -c "node '$here/tools/bake-all.mjs' --seed {} --ref '$ref' --out '$out/{}' > '$out/{}.log' 2>&1 || echo 'seed {} failed' >&2"
node "$here/tools/bake-roam.mjs"
node "$here/tools/place-pack.mjs" --land
node "$here/tools/bake-stones.mjs"
node "$here/tools/seed-pack.mjs" --land
node "$here/tools/bake-map.mjs"
node "$here/tools/land-summary.mjs"

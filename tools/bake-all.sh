#!/usr/bin/env bash
# Bakes every cell of every seed a new game can start on (src/data/sets.mjs SET_SEEDS, the reference's playtest list) by the land maker's port into baked/land/<version>/seeds/<seed>/, N seeds
# side by side, then writes the summary baked/land-summary.json (each place's format 2 file first: tools/place-pack.mjs --land; the stones of each seed: tools/bake-stones.mjs, then each seed's map:
# tools/bake-map.mjs). The realm, creatures and roam files of each seed are copied from the land version named in the first argument (no port makes them yet: tools/bake-all.mjs).
# usage: tools/bake-all.sh <land version to copy realm.json, creatures.json and roam.json from> [parallel jobs]      (default 10; each seed's process peaks near 300 MB)
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
pages="${1:?land version to copy the page files from}"
jobs="${2:-10}"
version="$(node -e "import('$here/src/data/sets.mjs').then((m) => console.log(m.SET_LAND_VERSION))")"
seeds="$(node -e "import('$here/src/data/sets.mjs').then((m) => console.log(m.SET_SEEDS.join(' ')))")"
out="$here/baked/land/$version/seeds"
mkdir -p "$out"
printf '%s\n' $seeds | xargs -P "$jobs" -I{} sh -c "node '$here/tools/bake-all.mjs' --seed {} --pages '$here/baked/land/$pages/seeds/{}' --out '$out/{}' > '$out/{}.log' 2>&1 || echo 'seed {} failed' >&2"
node "$here/tools/place-pack.mjs" --land
node "$here/tools/bake-stones.mjs"
node "$here/tools/bake-map.mjs"
node "$here/tools/land-summary.mjs"

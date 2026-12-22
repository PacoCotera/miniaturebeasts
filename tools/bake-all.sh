#!/usr/bin/env bash
# Bakes every cell of every seed a new game can start on (src/data/sets.mjs SET_SEEDS, the reference's playtest list) by the land
#    maker's port into baked/land/<version>/seeds/<seed>/, N seeds
# side by side, then writes the summary baked/land-summary.json (each seed's places, realm.json and creatures.json: tools/bake-all.mjs;
#    each seed's roam.json: tools/bake-roam.mjs; each place's
# format 2 file first: tools/place-pack.mjs --land; the stones of each seed: tools/bake-stones.mjs, then the four packs of each seed's
#    JSON: tools/seed-pack.mjs --land; each seed's map: tools/bake-map.mjs).
# The reference's tree is needed for four answers of the seed's page files that the port does not make yet (tools/bake-page-ref.mjs);
#    nothing else of the bake reads it. It is the land's reference: the pin with the owner-bug-161 roads (tools/land/ref-make.sh makes it
#    and is run here; the plain pin of parity/ref-unpack.sh has other trails, so other starts, for 6 of the 61 Cliffs lands).
# usage: tools/bake-all.sh <reference tree> [parallel jobs]      (default 10; each seed's process peaks near 300 MB)
#        tools/bake-all.sh <reference tree> [parallel jobs] --ring1 <biome>
#   the lands of that biome beside each seed's Meadows instead of the Meadows: each into lands/<across>-<down>/ of the seed's folder
#    (tools/land-slot.mjs), then the same stages
#   for those lands, then the lands' summary (tools/land-summary.mjs --lands). MB_LAND_ROOT=<folder> keeps them under
#    <folder>/land/<version>/seeds/ instead of baked/ (it needs land-rules/ and,
#   for the map, the tile set: baked/pack/ stays the tree's own).
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
ref="${1:?reference tree (a folder of your own; tools/land/ref-make.sh fills it)}"
bash "$here/tools/land/ref-make.sh" "$ref"
jobs="${2:-10}"
ring1="${4:-}"
version="$(node -e "import('$here/src/data/sets.mjs').then((m) => console.log(m.SET_LAND_VERSION))")"
seeds="$(node -e "import('$here/src/data/sets.mjs').then((m) => console.log(m.SET_SEEDS.join(' ')))")"
root="${MB_LAND_ROOT:-$here/baked}"
out="$root/land/$version/seeds"
mkdir -p "$out"
if [ -n "$ring1" ]; then
  # one line a land: <seed> <across>,<down>
  lands="$(node "$here/tools/land-slot.mjs" --ring1 "$ring1")"
  printf '%s\n' "$lands" | xargs -P "$jobs" -L 1 bash "$here/tools/bake-land.sh" "$here" "$ref" "$out"
  targets="$(printf '%s\n' "$lands" | while read -r s l; do printf '%s:%s ' "$s" "$l"; done)"
  node "$here/tools/bake-roam.mjs" $targets
  node "$here/tools/place-pack.mjs" --land $targets
  node "$here/tools/bake-stones.mjs" $targets
  node "$here/tools/seed-pack.mjs" --land $targets
  node "$here/tools/bake-map.mjs" $targets
  node "$here/tools/land-summary.mjs" --lands $targets
  exit 0
fi
printf '%s\n' $seeds | xargs -P "$jobs" -I{} sh -c "node '$here/tools/bake-all.mjs' --seed {} --ref '$ref' --out '$out/{}' > '$out/{}.log' 2>&1 || echo 'seed {} failed' >&2"
node "$here/tools/bake-roam.mjs"
node "$here/tools/place-pack.mjs" --land
node "$here/tools/bake-stones.mjs"
node "$here/tools/seed-pack.mjs" --land
node "$here/tools/bake-map.mjs"
node "$here/tools/land-summary.mjs"

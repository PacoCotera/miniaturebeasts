// Like set-files.mjs, with one more place to look: a seed that baked/seeds does not hold is read from `<root>/<seed>/` (parity/bake-saves-scratch.mjs writes there), and with `only` (a set of cells) only the places of
// those cells are read (a scratch seed holds the places of every save of its seed, more than the rewrite's PLACES_MAX of 32).
//   set_files_at(seed, root, only)        root: the scratch seeds folder (default .scratch/seeds); only: a Set of cells or nothing
//   cells_of_save(record)                  the cells a save stands in, has been in or can reach (as tools/bake-save.mjs chooses them)
import { readFileSync, existsSync } from 'node:fs';
import { set_files } from './set-files.mjs';
import { SET_LAND_VERSION } from '../src/data/sets.mjs';

const BAKED = new URL('../baked/', import.meta.url).pathname;
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
export const SCRATCH_SEEDS = new URL('../.scratch/seeds/', import.meta.url).pathname;

export const PLACES_CAP = 32;   // data/save-limits.mjs PLACES_MAX: the rewrite's game holds this many places

// Every cell the save needs: where it stands, the cells entered or been in, the reach (in the record's order). `cap` keeps the first that many in that order: a save that needs more than the game holds cannot be
// opened whole (a finding of the pass), and is played on the part the game can hold.
export function cells_needed(r) {
  const cells = new Set([r.exp_cell]);
  for (let c = 0; c < r.into.length; c++) if (r.into[c] || r.been[c]) cells.add(c);
  for (let i = 0; i < r.reach_count; i++) cells.add(r.reach[i]);
  return cells;
}

export function cells_of_save(r, cap = PLACES_CAP) {
  const all = [...cells_needed(r)];
  return new Set(all.slice(0, cap));
}

// The land of the current version (baked/land/<SET_LAND_VERSION>/seeds/<seed>/: every cell of the 48 playtest seeds, with the fits and the sides) when it holds the seed: the places of `only`, in cell order.
function land_files(seed, only) {
  const dir = BAKED + 'land/' + SET_LAND_VERSION + '/seeds/' + seed + '/';
  if (!existsSync(dir + 'creatures.json')) return null;
  const creatures = json(dir + 'creatures.json');
  const ids = Object.keys(creatures.places).filter((id) => !only || only.has(creatures.places[id].cell)).sort((a, b) => creatures.places[a].cell - creatures.places[b].cell);
  return {
    realm: json(dir + 'realm.json'), creatures: creatures, places: ids.map((id) => json(dir + 'places/' + id + '.json')),
    blocked: Uint8Array.from(json(BAKED + 'walk.json').T_BLOCK), sprites: json(BAKED + 'tiles/ninja-test.json').sprites,
    stones: existsSync(dir + 'stones.json') ? json(dir + 'stones.json') : null,   // every place's stones, the far ones too (tools/bake-stones.mjs)
    roam: existsSync(dir + 'roam.json') ? json(dir + 'roam.json') : null,         // the edges, the gate and the creature list (tools/bake-roam.mjs)
    map: existsSync(dir + 'map.bin') ? new Uint8Array(readFileSync(dir + 'map.bin')) : null,   // the land's pictures at three sizes (tools/bake-map.mjs)
  };
}

// A save replay (`only` given) reads the land of the current version or stops: an older land (baked/seeds, .scratch/seeds, the first set) has no fits and other sides, so a replay run on it "differs" with no rule wrong.
// LAND_FALLBACK=1 keeps the fallback for a deliberate control run and says so.
// Only a missing land folder stops (the link is not there): a seed the 48 do not hold (36, say) is read from .scratch/seeds as before, with the land linked.
export function land_dir(seed) { return BAKED + 'land/' + SET_LAND_VERSION + '/seeds/' + seed + '/'; }
export function land_message(seed) {
  return `parity: the land is not there: looked for ${land_dir(seed)}creatures.json (seed ${seed}) and the folder ${BAKED}land/${SET_LAND_VERSION}/seeds/; link it with: bash tools/worktree-ready.sh <this worktree>   (LAND_FALLBACK=1 reads the older land, for a control run only)`;
}

export function set_files_at(seed, root, only) {
  const land = only ? land_files(seed, only) : null;
  if (land) return land;
  if (only) {
    const linked = existsSync(BAKED + 'land/' + SET_LAND_VERSION + '/seeds/');
    if (!linked && process.env.LAND_FALLBACK !== '1') { console.error(land_message(seed)); process.exit(1); }
    if (process.env.LAND_FALLBACK === '1') console.error('parity: LAND_FALLBACK=1 is on: the older land is read for seed ' + seed);
  }
  const base = root || SCRATCH_SEEDS;
  if (seed === 1 || existsSync(BAKED + 'seeds/' + seed + '/index.json') || !existsSync(base + seed + '/index.json')) return set_files(seed);
  const dir = base + seed + '/';
  const tiles = json(BAKED + 'tiles/ninja-test.json');
  let places = json(dir + 'index.json').places.map((id) => json(dir + 'places/' + id + '.json'));
  if (only) places = places.filter((p) => only.has(p.cell));
  return {
    realm: json(dir + 'realm.json'), creatures: json(dir + 'creatures.json'), places,
    blocked: Uint8Array.from(json(BAKED + 'walk.json').T_BLOCK), sprites: tiles.sprites,
    roam: existsSync(dir + 'roam.json') ? json(dir + 'roam.json') : null,
    map: null,   // a scratch seed has no map file
    stones: existsSync(dir + 'stones.json') ? json(dir + 'stones.json') : null,   // MB_LAND_ROOT=<a folder with land/<version>/seeds/<seed> linked to these> node tools/bake-stones.mjs <seed> writes it
  };
}

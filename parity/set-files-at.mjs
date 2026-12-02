// Like set-files.mjs, with one more place to look: a seed that baked/seeds does not hold is read from `<root>/<seed>/` (parity/bake-saves-scratch.mjs writes there), and with `only` (a set of cells) only the places of
// those cells are read (a scratch seed holds the places of every save of its seed, more than the rewrite's PLACES_MAX of 32).
//   set_files_at(seed, root, only)        root: the scratch seeds folder (default .scratch/seeds); only: a Set of cells or nothing
//   cells_of_save(record)                  the cells a save stands in, has been in or can reach (as tools/bake-save.mjs chooses them)
import { readFileSync, existsSync } from 'node:fs';
import { set_files } from './set-files.mjs';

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

export function set_files_at(seed, root, only) {
  const base = root || SCRATCH_SEEDS;
  if (seed === 1 || existsSync(BAKED + 'seeds/' + seed + '/index.json') || !existsSync(base + seed + '/index.json')) return set_files(seed);
  const dir = base + seed + '/';
  const tiles = json(BAKED + 'tiles/ninja-test.json');
  let places = json(dir + 'index.json').places.map((id) => json(dir + 'places/' + id + '.json'));
  if (only) places = places.filter((p) => only.has(p.cell));
  return {
    realm: json(dir + 'realm.json'), creatures: json(dir + 'creatures.json'), places,
    blocked: Uint8Array.from(json(BAKED + 'walk.json').T_BLOCK), sprites: tiles.sprites,
  };
}

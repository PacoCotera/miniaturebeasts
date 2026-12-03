// Reads the files of a set from disk for the node scripts: what the page fetches, as parsed JSON, in the shape store/set.mjs takes.
//   set_files(seed)   the new game's set for seed 1 (baked/), the baked/seeds/<seed>/ set for any other
import { readFileSync } from 'node:fs';
import { SET_NEW_SEED, SET_NEW_PLACES } from '../src/data/sets.mjs';
import { tiles_load } from '../src/store/tiles.mjs';
import { PACK_OK } from '../src/store/pack.mjs';

const BAKED = new URL('../baked/', import.meta.url).pathname;
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));

// The tile set of baked/pack/tiles.pack (store/tiles.mjs), whole or the script stops.
export function tile_set() {
  const made = tiles_load(new Uint8Array(readFileSync(BAKED + 'pack/tiles.pack')));
  if (made.err !== PACK_OK) throw new Error('baked/pack/tiles.pack is not whole (code ' + made.err + ')');
  return made.set;
}

export function set_files(seed) {
  const dir = seed === SET_NEW_SEED ? BAKED : BAKED + 'seeds/' + seed + '/';
  const ids = seed === SET_NEW_SEED ? SET_NEW_PLACES : json(dir + 'index.json').places;
  const tiles = tile_set();
  return {
    realm: json(dir + 'realm.json'), creatures: json(dir + 'creatures.json'), places: ids.map((id) => json(dir + 'places/' + id + '.json')),
    blocked: tiles.blocked, tiles,
  };
}

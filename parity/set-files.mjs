// Reads the files of a set from disk for the node scripts: what the page fetches, as parsed JSON, in the shape store/set.mjs takes.
//   set_files(seed)   the new game's set for seed 1 (baked/), the baked/seeds/<seed>/ set for any other
import { readFileSync } from 'node:fs';
import { SET_NEW_SEED, SET_NEW_PLACES } from '../src/data/sets.mjs';

const BAKED = new URL('../baked/', import.meta.url).pathname;
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));

export function set_files(seed) {
  const dir = seed === SET_NEW_SEED ? BAKED : BAKED + 'seeds/' + seed + '/';
  const ids = seed === SET_NEW_SEED ? SET_NEW_PLACES : json(dir + 'index.json').places;
  const tiles = json(BAKED + 'tiles/ninja-test.json');
  return {
    realm: json(dir + 'realm.json'), creatures: json(dir + 'creatures.json'), places: ids.map((id) => json(dir + 'places/' + id + '.json')),
    blocked: Uint8Array.from(json(BAKED + 'walk.json').T_BLOCK), sprites: tiles.sprites,
  };
}

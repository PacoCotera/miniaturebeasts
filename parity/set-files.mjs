// Reads the files of a set from disk for the node scripts: what the page fetches, in the shape store/set.mjs takes (the places as the bytes of
// their records). An older set holds JSON files only: the bridges (tools/place-pack.mjs, tools/seed-pack.mjs) make their records.
//   set_files(seed)   the new game's set for seed 1 (baked/), the baked/seeds/<seed>/ set for any other
import { readFileSync } from 'node:fs';
import { place_json_bytes } from '../tools/place-pack.mjs';
import { realm_json_bytes, manifest_json_bytes } from '../tools/seed-pack.mjs';
import { SET_NEW_SEED, SET_NEW_PLACES } from '../src/data/sets.mjs';
import { tiles_load } from '../src/store/tiles.mjs';
import { place_new, place_view, PLACE_VIEW_OK } from '../src/store/place.mjs';
import { PACK_OK } from '../src/store/pack.mjs';

const BAKED = new URL('../baked/', import.meta.url).pathname;
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));

// The cells of a set's places (set_files(...).places: the bytes of their records), in their order.
export function places_cells(places) {
  const place = place_new();
  return places.map((bytes) => {
    if (place_view(bytes, place) !== PLACE_VIEW_OK) throw new Error('a place of the set is not a record');
    return place.cell;
  });
}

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
    realm: realm_json_bytes(json(dir + 'realm.json')), creatures: manifest_json_bytes(json(dir + 'creatures.json')),
    places: ids.map((id) => place_json_bytes(json(dir + 'places/' + id + '.json'))),
    blocked: tiles.blocked, tiles,
  };
}

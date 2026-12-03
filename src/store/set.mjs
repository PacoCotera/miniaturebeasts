// The places a game is played in: the realm of one seed and the places of it, made into what the rules read (the world record, one
// level for each place, who lives in it). A place comes in as the bytes of its record (docs/place-format-2.md: the page fetches
// places/<cell>.bin, a script reads it from disk); a file that is not whole comes back as an error code and the place's cell, never a
// throw.
import { place_new, place_view, PLACE_VIEW_OK } from './place.mjs';
import { level_make } from './level.mjs';
import { realm_load, REALM_OK } from './realm.mjs';
import { world_new, world_add } from '../state/world.mjs';
import { creatures_load, creatures_ranks, CREATURES_OK } from './creatures.mjs';
import { stones_load, STONES_OK } from './stones.mjs';
import { roam_load, ROAM_OK } from './roam.mjs';
import { mapfile_new, mapfile_load, MAPFILE_OK } from './mapfile.mjs';
import { MAP_CELLS, PLACES_MAX } from '../data/expedition.mjs';

export const SET_OK = 0;
const SET_ERR_REALM = 1;
const SET_ERR_PLACE = 2;
const SET_ERR_CREATURES = 3;
const SET_ERR_SIZE = 4;       // more places than the game has slots for
const SET_ERR_STONES = 5;     // the seed's stones file is not whole
const SET_ERR_ROAM = 6;       // the seed's roam file is not whole
const SET_ERR_MAP = 7;        // the seed's map file is not whole

// The seed's map.bin (its bytes), or null for none: the map then draws no land.
function map_load(map, bytes) {
  return bytes ? mapfile_load(map, bytes) : MAPFILE_OK;
}

// The cells the seed's manifest has a place for: 1 for each, 0 for a cell the reference makes none of.
function has_make(creatures) {
  const has = new Uint8Array(MAP_CELLS);
  if (creatures && creatures.places) for (const id of Object.keys(creatures.places)) has[creatures.places[id].cell] = 1;
  return has;
}

// src: { realm, creatures, places: [the bytes of each place's record], blocked: the walk table's blocked list, tiles: the tile set
// (store/tiles.mjs), stones: the seed's stones.json parsed (or absent), roam: the same, map: the seed's map.bin's bytes (or null for
// none) }. Returns { err, what, world, places, has, seed }: places[cell] is the record of a cell's place (null for a cell the game does
// not hold; its arrays look into the bytes handed in, which stay alive with it), world.lv[cell] its level, has[cell] 1 where the
// manifest has a place, and `what` the cell of the place that was not whole (empty when the bytes were not a record).
export function set_build(src) {
  const out = {
    err: SET_OK, what: '', world: null, places: new Array(MAP_CELLS).fill(null), has: has_make(src.creatures), seed: 0, map: mapfile_new(),
    creatures: src.creatures, blocked: src.blocked, tiles: src.tiles
  };
  const realm = realm_load(src.realm);
  if (realm.err !== REALM_OK) { out.err = SET_ERR_REALM; return out; }
  if (src.places.length > PLACES_MAX) { out.err = SET_ERR_SIZE; return out; }
  out.seed = src.realm.seed;
  if (src.creatures && src.creatures.places) creatures_ranks(src.creatures, realm.realm.loika_rank);
  out.world = world_new(realm.realm);
  // src.stones: the seed's baked stones, or null for none
  if (stones_load(out.world.stones, src.stones) !== STONES_OK) { out.err = SET_ERR_STONES; return out; }
  // src.roam: the seed's baked edges, gate and creature list, or null for none
  if (roam_load(realm.realm, src.roam) !== ROAM_OK) { out.err = SET_ERR_ROAM; return out; }
  if (map_load(out.map, src.map) !== MAPFILE_OK) { out.err = SET_ERR_MAP; return out; }
  for (let i = 0; i < src.places.length; i++) {
    const err = set_add(out, src.places[i]);
    if (err !== SET_OK) { out.err = err; return out; }
  }
  return out;
}

// One more place (the bytes of its record) into a set the page holds already: a place is fetched when a walk comes to it and added here
// (main-load.mjs). The set keeps the record, which looks into `bytes`: the caller never reuses them. Returns SET_OK or the code it failed
// with (`what` names the cell, once the bytes are a record). A place the set holds already is left as it is.
export function set_add(set, bytes) {
  const place = place_new();
  if (place_view(bytes, place) !== PLACE_VIEW_OK) { set.what = ''; return SET_ERR_PLACE; }
  if (set.world.lv[place.cell] !== null) return SET_OK;
  const slot = world_add(set.world, place.cell, level_make(place, set.blocked));
  if (slot < 0) { set.what = String(place.cell); return SET_ERR_PLACE; }
  set.places[slot] = place;
  const cr = creatures_load(place, set.tiles, set.creatures);
  if (cr.err !== CREATURES_OK) { set.what = String(place.cell); return SET_ERR_CREATURES; }
  set.world.lv[slot].cw = cr.cw;
  return SET_OK;
}

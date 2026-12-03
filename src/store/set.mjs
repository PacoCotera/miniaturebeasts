// The places a game is played in: the realm of one seed and the baked places of it, made into what the rules read (the world record, one level for each place, who lives in it).
// The bytes come in as parsed JSON from the caller (the page fetches them, a script reads them from disk); a file that is not whole comes back as an error code and the place's name, never a throw.
import { baked_place_load, BAKED_OK } from './baked.mjs';
import { level_make } from './level.mjs';
import { realm_load, REALM_OK } from './realm.mjs';
import { world_new, world_add } from '../state/world.mjs';
import { creatures_load, creatures_ranks, CREATURES_OK } from './creatures.mjs';
import { stones_load, STONES_OK } from './stones.mjs';
import { roam_load, ROAM_OK } from './roam.mjs';
import { mapfile_new, mapfile_load, MAPFILE_OK } from './mapfile.mjs';
import { MAP_CELLS, PLACES_MAX } from '../data/expedition.mjs';

export const SET_OK = 0;
export const SET_ERR_REALM = 1;
export const SET_ERR_PLACE = 2;
export const SET_ERR_CREATURES = 3;
export const SET_ERR_SIZE = 4;       // more places than the game has slots for
export const SET_ERR_STONES = 5;     // the seed's stones file is not whole
export const SET_ERR_ROAM = 6;       // the seed's roam file is not whole
export const SET_ERR_MAP = 7;        // the seed's map file is not whole

// The seed's map.bin (its bytes), or null for none: the map then draws no land.
function map_load(map, bytes) {
  return bytes ? mapfile_load(map, bytes) : MAPFILE_OK;
}

// src: { realm, creatures, places: [parsed place files], blocked: the walk table's blocked list, sprites: the tile set's sprite table,
// stones: the seed's stones.json parsed (or absent), roam: the same, map: the seed's map.bin's bytes (or null for none) }.
// Returns { err, what, world, places, seed }: places[cell] is the baked place of a cell (null for a cell the game does not hold), world.lv[cell] its level, and `what` the id of the file that was not whole.
export function set_build(src) {
  const out = { err: SET_OK, what: '', world: null, places: new Array(MAP_CELLS).fill(null), seed: 0, map: mapfile_new(), creatures: src.creatures, blocked: src.blocked, sprites: src.sprites };
  const realm = realm_load(src.realm);
  if (realm.err !== REALM_OK) { out.err = SET_ERR_REALM; return out; }
  if (src.places.length > PLACES_MAX) { out.err = SET_ERR_SIZE; return out; }
  out.seed = src.realm.seed;
  if (src.creatures && src.creatures.places) creatures_ranks(src.creatures, realm.realm.loika_rank);
  out.world = world_new(realm.realm);
  if (stones_load(out.world.stones, src.stones) !== STONES_OK) { out.err = SET_ERR_STONES; return out; }   // src.stones: the seed's baked stones, or null for none
  if (roam_load(realm.realm, src.roam) !== ROAM_OK) { out.err = SET_ERR_ROAM; return out; }   // src.roam: the seed's baked edges, gate and creature list, or null for none
  if (map_load(out.map, src.map) !== MAPFILE_OK) { out.err = SET_ERR_MAP; return out; }
  for (let i = 0; i < src.places.length; i++) {
    const err = set_add(out, src.places[i]);
    if (err !== SET_OK) { out.err = err; return out; }
  }
  return out;
}

// One more baked place (its parsed file) into a set the page holds already: a place is fetched when a walk comes to it and added here (main-load.mjs). Returns SET_OK or the code it failed with
// (`what` names the file). A place the set holds already is left as it is.
export function set_add(set, rec) {
  const made = baked_place_load(rec);
  if (made.err !== BAKED_OK) { set.what = String(rec.id); return SET_ERR_PLACE; }
  if (set.world.lv[made.place.cell] !== null) return SET_OK;
  const slot = world_add(set.world, made.place.cell, level_make(made.place.grid, set.blocked), made.place.type);
  if (slot < 0) { set.what = String(rec.id); return SET_ERR_PLACE; }
  set.places[slot] = made.place;
  const cr = creatures_load(made.place, set.sprites, set.creatures);
  if (cr.err !== CREATURES_OK) { set.what = made.place.id; return SET_ERR_CREATURES; }
  set.world.lv[slot].cw = cr.cw;
  return SET_OK;
}

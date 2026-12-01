// The places a game is played in (step 8b): the realm of one seed and the baked places of it, made into what the rules read (the world record, one level for each place, who lives in it).
// The bytes come in as parsed JSON from the caller (the page fetches them, a script reads them from disk); a file that is not whole comes back as an error code and the place's name, never a throw.
import { baked_place_load, BAKED_OK } from './baked.mjs';
import { level_make } from './level.mjs';
import { realm_load, REALM_OK } from './realm.mjs';
import { world_new, world_add } from '../state/world.mjs';
import { creatures_load, CREATURES_OK } from './creatures.mjs';
import { MAP_CELLS, PLACES_MAX } from '../data/expedition.mjs';

export const SET_OK = 0;
export const SET_ERR_REALM = 1;
export const SET_ERR_PLACE = 2;
export const SET_ERR_CREATURES = 3;
export const SET_ERR_SIZE = 4;       // more places than the game has slots for

// src: { realm, creatures, places: [parsed place files], blocked: the walk table's blocked list, sprites: the tile set's sprite table }.
// Returns { err, what, world, places, seed }: places[cell] is the baked place of a cell (null for a cell the game does not hold), world.lv[cell] its level, and `what` the id of the file that was not whole.
export function set_build(src) {
  const out = { err: SET_OK, what: '', world: null, places: new Array(MAP_CELLS).fill(null), seed: 0 };
  const realm = realm_load(src.realm);
  if (realm.err !== REALM_OK) { out.err = SET_ERR_REALM; return out; }
  if (src.places.length > PLACES_MAX) { out.err = SET_ERR_SIZE; return out; }
  out.seed = src.realm.seed;
  out.world = world_new(realm.realm);
  for (let i = 0; i < src.places.length; i++) {
    const made = baked_place_load(src.places[i]);
    if (made.err !== BAKED_OK) { out.err = SET_ERR_PLACE; out.what = String(src.places[i].id); return out; }
    const slot = world_add(out.world, made.place.cell, level_make(made.place.grid, src.blocked), made.place.type);
    if (slot < 0) { out.err = SET_ERR_PLACE; out.what = String(src.places[i].id); return out; }
    out.places[slot] = made.place;
    const cr = creatures_load(made.place, src.sprites, src.creatures);
    if (cr.err !== CREATURES_OK) { out.err = SET_ERR_CREATURES; out.what = made.place.id; return out; }
    out.world.lv[slot].cw = cr.cw;
  }
  return out;
}

// The places a game is played in: the realm of one seed and the places of it, made into what the rules read (the world
// record, one level for each place, who lives in it). A place comes in as the bytes of its record (docs/place-format-3.md:
// the page fetches places/<cell>.bin, a script reads it from disk); a file that is not whole comes back as an error code and
// the place's cell, never a throw.
import { place_new, place_view, PLACE_VIEW_OK } from './place.mjs';
import { level_make } from './level.mjs';
import { heather_add } from './heather.mjs';
import { realm_load, REALM_OK } from './realm.mjs';
import { world_new, world_add } from '../state/world.mjs';
import { realm_land_kind } from '../state/realm.mjs';
import { hidden_fill, creatures_load, creatures_ranks, manifest_load, CREATURES_OK } from './creatures.mjs';
import { stones_load, STONES_OK } from './stones.mjs';
import { roam_load, ROAM_OK } from './roam.mjs';
import { mapfile_new, mapfile_load, MAPFILE_OK } from './mapfile.mjs';
import { MAP_CELLS, PLACES_MAX } from '../data/expedition.mjs';
import { LANDK_HILLS } from '../data/map.mjs';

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

// src: { realm, creatures, places: [the bytes of each place's record], blocked: the walk table's blocked list, tiles: the tile set
// (store/tiles.mjs), stones: the bytes of the seed's stones.bin (or null for none), roam: the seed's roam.bin (or null for none), map: the
// seed's map.bin (or null for none) }; `realm` and `creatures` are the bytes of realm.bin and manifest.bin. Returns { err, what, world,
// places, has, seed }: places[cell] is the record of a cell's place (null for a cell the game does not hold; its arrays look into the
// bytes handed in, which stay alive with it), world.lv[cell] its level, has[cell] 1 where the manifest has a place (the manifest's own
// table), and `what` the cell of the place that was not whole (empty when the bytes were not a record).
export function set_build(src) {
  const out = {
    err: SET_OK, what: '', world: null, places: new Array(MAP_CELLS).fill(null), has: null, seed: 0, map: mapfile_new(),
    creatures: null, blocked: src.blocked, tiles: src.tiles
  };
  const realm = realm_load(src.realm);
  if (realm.err !== REALM_OK) { out.err = SET_ERR_REALM; return out; }
  const manifest = manifest_load(src.creatures);
  if (manifest.err !== CREATURES_OK) { out.err = SET_ERR_CREATURES; return out; }
  if (src.places.length > PLACES_MAX) { out.err = SET_ERR_SIZE; return out; }
  out.seed = realm.realm.seed;
  out.creatures = manifest.manifest;
  out.has = manifest.manifest.has;
  creatures_ranks(manifest.manifest, realm.realm.loika_rank);
  out.world = world_new(realm.realm);
  out.world.map = out.map;   // the rules read the seed's landmarks through the world
  if (stones_load(out.world.stones, src.stones) !== STONES_OK) { out.err = SET_ERR_STONES; return out; }
  // the stones file holds a row only for places with stones; the manifest holds the four sides of every place (the same codes where both do)
  out.world.stones.sides = manifest.manifest.sides;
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
  hidden_fill(place, set.tiles, set.world.lv[slot].decal_on);
  // The Hills' heather is made now, from the land's seed and the place's own ground, after the level (the print rule's tiles) is made:
  // nothing of it is baked or fetched (store/heather.mjs).
  if (realm_land_kind(set.world.realm, set.world.slot) === LANDK_HILLS) heather_add(place, set.tiles, set.world.realm.seed, set.world.slot);
  return SET_OK;
}

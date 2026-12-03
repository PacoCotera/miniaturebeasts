// The tile set (store/tiles.mjs) and what a place names in it: node --test src/store/tiles.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tiles_load } from './tiles.mjs';
import { PACK_OK } from './pack.mjs';
import { place_new, place_view, PLACE_VIEW_OK } from './place.mjs';
import { place_json_bytes } from '../../tools/place-pack.mjs';

const D = new URL('../../baked/', import.meta.url);
const tiles = () => tiles_load(new Uint8Array(readFileSync(new URL('pack/tiles.pack', D))));

// A place file kept in git, packed by the bridge and viewed.
function a_place() {
  const place = place_new();
  const rec = JSON.parse(readFileSync(new URL('places/g7-36-52.json', D), 'utf8'));
  assert.equal(place_view(place_json_bytes(rec), place), PLACE_VIEW_OK);
  return place;
}

test('the tile set loads, its atlases whole frames', () => {
  const r = tiles();
  assert.equal(r.err, PACK_OK);
  assert.equal(r.set.atlas.length % (48 * 48), 0);
  assert.ok(r.set.palette.length <= 256);
});

test('every tile kind of a place has a row in the blocked table', () => {
  const place = a_place();
  const set = tiles().set;
  let top = 0;
  for (let i = 0; i < place.tiles.length; i++) if (place.tiles[i] > top) top = place.tiles[i];
  assert.ok(top < set.blocked.length);
});

test('a place only names tiles and sprites the set has', () => {
  const place = a_place();
  const set = tiles().set;
  const EMPTY = 65535;   // an empty point of a ground layer
  for (let i = 0; i < place.layer.length; i++) assert.ok(place.layer[i] === EMPTY || place.layer[i] < set.tile_at.length, 'layer point ' + i);
  for (let i = 0; i < place.decal_n; i++) assert.ok(place.decal_kind[i] < set.sprite_w.length);
  for (let i = 0; i < place.prop_n; i++) assert.ok(place.prop_kind[i] < set.sprite_w.length);
  for (let i = 0; i < place.crown_n; i++) assert.ok(place.crown_kind[i] < set.sprite_w.length);
});

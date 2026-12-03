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

// The pixel desk's told table (baked/tiles/told-table.json, sign 5aa09b521c): what the map draws land it has been told of through.
const ROAD_SAND = 136, RIVER_WATER = 122, ROCK = 207, MEADOW = 125;   // the numbers of the four in a place's 1 px picture
const FIRST_CREATURE_COLOUR = 227;                                    // the walk palette's numbers from here are the creatures' own

test('the told table is the signed file\'s 256 numbers', () => {
  const signed = JSON.parse(readFileSync(new URL('tiles/told-table.json', D), 'utf8')).table;
  assert.deepEqual([...tiles().set.told], signed);
});

test('the told table gives a number of the walk palette and never a creature\'s colour', () => {
  const told = tiles().set.told;
  assert.equal(told.length, 256);
  for (let c = 0; c < 256; c++) assert.ok(told[c] < FIRST_CREATURE_COLOUR, 'colour ' + c + ' goes to ' + told[c]);
});

test('road, river, rock and meadow stay four different colours through the told table', () => {
  const told = tiles().set.told;
  const four = new Set([ROAD_SAND, RIVER_WATER, ROCK, MEADOW].map((c) => told[c]));
  assert.equal(four.size, 4);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { land_recipe_at, GROUND, GROUND_KEYS, GR_LITTER_AT, GR_TURF, GR_SHORE, BLEND } from './ground.mjs';
import { BIOME_WOODS, BIOME_DOWNS, BIOME_MIXED, BIOME_MERES } from './biome.mjs';

const N = 3;
const SW = 40;
const SH = 50;
const slots = Int8Array.from([
  BIOME_MIXED, BIOME_WOODS, BIOME_DOWNS,
  BIOME_MIXED, BIOME_MIXED, BIOME_MIXED,
  BIOME_MERES, BIOME_MIXED, BIOME_MIXED,
]);
const row = (code) => Array.from(GROUND.subarray(code * GROUND_KEYS, (code + 1) * GROUND_KEYS));

test('the middle of a slot has its biome\'s own recipe', () => {
  const out = new Float64Array(GROUND_KEYS);
  land_recipe_at(slots, N, SW, SH, SW + 20, 25, out);
  assert.deepEqual(Array.from(out), row(BIOME_WOODS));
  land_recipe_at(slots, N, SW, SH, 2 * SW + 20, 25, out);
  assert.equal(out[GR_TURF], 0.95);
});

test('a tile on the edge of two slots is the mean of their recipes, and the blend ends BLEND tiles in', () => {
  const out = new Float64Array(GROUND_KEYS);
  land_recipe_at(slots, N, SW, SH, SW - 1, 25, out);
  const wl = 0.5 - 0.5 / (2 * BLEND);
  assert.ok(Math.abs(out[GR_LITTER_AT] - (wl * 0.25 + (1 - wl) * 0.75)) < 1e-12);
  land_recipe_at(slots, N, SW, SH, SW + 2 * BLEND, 25, out);
  assert.deepEqual(Array.from(out), row(BIOME_WOODS));
});

test('the shore width of the meres comes through only near that slot', () => {
  const out = new Float64Array(GROUND_KEYS);
  land_recipe_at(slots, N, SW, SH, 20, 2 * SH + 25, out);
  assert.equal(out[GR_SHORE], 3);
  land_recipe_at(slots, N, SW, SH, 20, 20, out);
  assert.equal(out[GR_SHORE], 0);
});

test('a tile outside the atlas reads the nearest slot', () => {
  const a = new Float64Array(GROUND_KEYS);
  const b = new Float64Array(GROUND_KEYS);
  land_recipe_at(slots, N, SW, SH, -50, -50, a);
  land_recipe_at(slots, N, SW, SH, 0, 0, b);
  assert.deepEqual(Array.from(a), Array.from(b));
});

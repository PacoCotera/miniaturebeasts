// Unit tests of majority and the 2 x 2 minimum on windows of 12 x 12 made by hand. Run: node --test src/land/passes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  TV_WATER, TV_SAND, TV_PATH, TV_GRASS, TV_CLIFF, TV_THICKET, LAND_VALUES_NONE, LAND_VALUES_CLIFF, land_pairs_build,
} from './terrain-k.mjs';
import { land_work_make } from './passes-work.mjs';
import { land_majority, land_min_feature } from './passes.mjs';

const RULES = new URL('../../baked/land-rules/', import.meta.url).pathname;
land_pairs_build(JSON.parse(readFileSync(RULES + 'set.json', 'utf8')), JSON.parse(readFileSync(RULES + 'terrain.json', 'utf8')));

const N = 12;
const CODES = { g: TV_GRASS, w: TV_WATER, s: TV_SAND, t: TV_THICKET, c: TV_CLIFF, p: TV_PATH };
const make = (rows) => Uint8Array.from(rows.join('').split('').map((ch) => CODES[ch]));
const rows = (t) => Array.from({ length: N }, (_, y) => Array.from(t.subarray(y * N, y * N + N), (v) => Object.keys(CODES).find((k) => CODES[k] === v)).join(''));
const fill = (v) => new Uint8Array(N * N).fill(v);
const put = (t, x, y, v) => { t[y * N + x] = v; };

test('majority: a tile with at most two of its own among eight takes the commonest; a 2 x 2 block keeps its tiles', () => {
  const t = fill(TV_GRASS);
  put(t, 5, 5, TV_WATER);
  land_majority(t, N, N, 2, land_work_make(N, N));
  assert.deepEqual(Array.from(t), Array.from(fill(TV_GRASS)));
  const u = fill(TV_GRASS);
  for (const [x, y] of [[5, 5], [6, 5], [5, 6], [6, 6]]) put(u, x, y, TV_WATER);
  land_majority(u, N, N, 2, land_work_make(N, N));
  assert.equal(u[5 * N + 5], TV_WATER);
  assert.equal(u[6 * N + 6], TV_WATER);
});

test('2 x 2 minimum: a lone tile of each kind goes to its neighbours\' terrain', () => {
  for (const v of [TV_WATER, TV_SAND, TV_THICKET, TV_PATH]) {
    const t = fill(TV_GRASS);
    put(t, 5, 5, v);
    land_min_feature(t, N, N, LAND_VALUES_NONE, LAND_VALUES_NONE, 8, false, null, null, land_work_make(N, N));
    assert.equal(t[5 * N + 5], TV_GRASS);
  }
});

test('2 x 2 minimum: a block of 2 x 2 stays; a skipped value and a held tile stay', () => {
  const t = fill(TV_GRASS);
  for (const [x, y] of [[4, 4], [5, 4], [4, 5], [5, 5]]) put(t, x, y, TV_WATER);
  land_min_feature(t, N, N, LAND_VALUES_NONE, LAND_VALUES_NONE, 8, false, null, null, land_work_make(N, N));
  assert.equal(t[4 * N + 4], TV_WATER);
  const c = fill(TV_GRASS);
  put(c, 5, 5, TV_CLIFF);
  land_min_feature(c, N, N, LAND_VALUES_CLIFF, LAND_VALUES_CLIFF, 8, false, null, null, land_work_make(N, N));
  assert.equal(c[5 * N + 5], TV_CLIFF);
  const h = fill(TV_GRASS);
  put(h, 5, 5, TV_WATER);
  const hold = new Uint8Array(N * N);
  hold[5 * N + 5] = 1;
  land_min_feature(h, N, N, LAND_VALUES_NONE, LAND_VALUES_NONE, 8, false, null, hold, land_work_make(N, N));
  assert.equal(h[5 * N + 5], TV_WATER);
});

test('2 x 2 minimum with toGrass: a bit of grass joins the terrain round it; a path only in a lane, and never given up', () => {
  const t = fill(TV_WATER);
  put(t, 5, 5, TV_GRASS);
  land_min_feature(t, N, N, LAND_VALUES_NONE, LAND_VALUES_NONE, 4, true, null, null, land_work_make(N, N));
  assert.equal(t[5 * N + 5], TV_WATER);
  const p = fill(TV_PATH);
  put(p, 5, 5, TV_GRASS);
  const lane = new Uint8Array(N * N);
  land_min_feature(p, N, N, LAND_VALUES_NONE, LAND_VALUES_NONE, 4, true, lane, null, land_work_make(N, N));
  assert.equal(p[5 * N + 5], TV_GRASS);
  assert.equal(p[0], TV_PATH);
  lane.fill(1);
  land_min_feature(p, N, N, LAND_VALUES_NONE, LAND_VALUES_NONE, 4, true, lane, null, land_work_make(N, N));
  assert.equal(p[5 * N + 5], TV_PATH);
});


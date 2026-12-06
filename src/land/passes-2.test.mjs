// Unit tests of the passes of passes-2.mjs (banks, pools, bays, pockets) on windows of 12 x 12 made by hand. Run: node --test src/land/passes-2.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  TV_WATER, TV_SAND, TV_PATH, TV_GRASS, TV_CLIFF, TV_THICKET, LAND_VALUES_NONE, LAND_VALUES_CLIFF, land_pairs_build,
} from './terrain-k.mjs';
import { land_work_make } from './passes-work.mjs';
import { land_majority, land_min_feature } from './passes.mjs';
import { land_break_banks, land_drop_pools, land_smooth_bays, land_fill_pockets } from './passes-2.mjs';

const RULES = new URL('../../baked/land-rules/', import.meta.url).pathname;
land_pairs_build(JSON.parse(readFileSync(RULES + 'set.json', 'utf8')), JSON.parse(readFileSync(RULES + 'terrain.json', 'utf8')));

const N = 12;
const CODES = { g: TV_GRASS, w: TV_WATER, s: TV_SAND, t: TV_THICKET, c: TV_CLIFF, p: TV_PATH };
const make = (rows) => Uint8Array.from(rows.join('').split('').map((ch) => CODES[ch]));
const rows = (t) => Array.from({ length: N }, (_, y) => Array.from(t.subarray(y * N, y * N + N), (v) => Object.keys(CODES).find((k) => CODES[k] === v)).join(''));
const fill = (v) => new Uint8Array(N * N).fill(v);
const put = (t, x, y, v) => { t[y * N + x] = v; };

test('banks: a bank of the sea 12 tiles along a column is cut into stretches; every second stands out', () => {
  const t = fill(TV_GRASS);
  for (let y = 0; y < N; y++) for (let x = 0; x <= 5; x++) put(t, x, y, TV_WATER);
  land_break_banks(t, N, N, new Uint8Array(N * N).fill(1));
  const col = Array.from({ length: N }, (_, y) => t[y * N + 6]);
  const [G, W] = [TV_GRASS, TV_WATER];
  assert.deepEqual(col, [G, G, G, W, W, W, G, G, G, W, W, W]);
});

test('banks: a bank along a row is cut the same way, and a bank off the sea\'s mask is left', () => {
  const t = fill(TV_GRASS);
  for (let y = 0; y <= 5; y++) for (let x = 0; x < N; x++) put(t, x, y, TV_WATER);
  const off = t.slice();
  land_break_banks(off, N, N, new Uint8Array(N * N));
  assert.deepEqual(Array.from(off), Array.from(t));
  land_break_banks(t, N, N, new Uint8Array(N * N).fill(1));
  const row = Array.from({ length: N }, (_, x) => t[6 * N + x]);
  const [G, W] = [TV_GRASS, TV_WATER];
  assert.deepEqual(row, [G, G, G, W, W, W, G, G, G, W, W, W]);
});

test('pools: a pool of 3 tiles goes; 3 x 3 stays; a pool on the window\'s rim stays', () => {
  const t = fill(TV_GRASS);
  for (const [x, y] of [[4, 4], [5, 4], [4, 5]]) put(t, x, y, TV_WATER);
  for (let y = 7; y <= 9; y++) for (let x = 7; x <= 9; x++) put(t, x, y, TV_WATER);
  put(t, 0, 1, TV_WATER);
  put(t, 0, 2, TV_WATER);
  land_drop_pools(t, N, N, land_work_make(N, N));
  assert.equal(t[4 * N + 4], TV_GRASS);
  assert.equal(t[4 * N + 5], TV_GRASS);
  assert.equal(t[8 * N + 8], TV_WATER);
  assert.equal(t[1 * N], TV_WATER);
});

test('bays: a bay 2 wide and a strip go; a gap of grass narrower than 3 fills', () => {
  const t = fill(TV_GRASS);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (x < 9 || (y > 8)) put(t, x, y, TV_WATER);
  for (let y = 2; y < 6; y++) { put(t, 3, y, TV_GRASS); put(t, 4, y, TV_GRASS); }
  land_smooth_bays(t, N, N, TV_WATER, land_work_make(N, N));
  assert.equal(t[3 * N + 3], TV_WATER);
  assert.equal(t[3 * N + 4], TV_WATER);
  const u = fill(TV_GRASS);
  for (let y = 1; y < 8; y++) { put(u, 5, y, TV_WATER); put(u, 6, y, TV_WATER); }
  land_smooth_bays(u, N, N, TV_WATER, land_work_make(N, N));
  assert.equal(u[3 * N + 5], TV_GRASS);
  assert.equal(u[3 * N + 6], TV_GRASS);
  const v = fill(TV_GRASS);
  for (let y = 3; y < 9; y++) for (let x = 3; x < 9; x++) put(v, x, y, TV_THICKET);
  land_smooth_bays(v, N, N, TV_THICKET, land_work_make(N, N));
  assert.equal(v[5 * N + 5], TV_THICKET);
});

test('pockets: a pocket behind thicket is filled; a pocket with a gate, or on an island, stays', () => {
  const ring = () => {
    const t = fill(TV_GRASS);
    for (let y = 3; y <= 8; y++) for (let x = 3; x <= 8; x++) put(t, x, y, TV_THICKET);
    for (let y = 5; y <= 6; y++) for (let x = 5; x <= 6; x++) put(t, x, y, TV_GRASS);
    return t;
  };
  const none = new Uint8Array(N * N);
  const t = ring();
  assert.equal(land_fill_pockets(t, N, N, none, null, land_work_make(N, N)), 4);
  assert.equal(t[5 * N + 5], TV_THICKET);
  const g = ring();
  const gate = new Uint8Array(N * N);
  gate[5 * N + 5] = 1;
  assert.equal(land_fill_pockets(g, N, N, none, gate, land_work_make(N, N)), 0);
  assert.equal(g[5 * N + 5], TV_GRASS);
  const i = ring();
  const island = new Uint8Array(N * N);
  island[6 * N + 6] = 1;
  assert.equal(land_fill_pockets(i, N, N, island, null, land_work_make(N, N)), 0);
  const w = fill(TV_GRASS);
  for (let y = 3; y <= 8; y++) for (let x = 3; x <= 8; x++) put(w, x, y, TV_WATER);
  put(w, 5, 5, TV_GRASS);
  put(w, 6, 5, TV_GRASS);
  assert.equal(land_fill_pockets(w, N, N, none, null, land_work_make(N, N)), 2);
  assert.equal(w[5 * N + 5], TV_WATER);
});

test('every pass returns the window it was given unchanged when it has nothing to do', () => {
  const t = fill(TV_GRASS);
  const w = land_work_make(N, N);
  land_majority(t, N, N, 2, w);
  land_min_feature(t, N, N, LAND_VALUES_NONE, LAND_VALUES_NONE, 8, true, null, null, w);
  land_break_banks(t, N, N, new Uint8Array(N * N).fill(1));
  land_drop_pools(t, N, N, w);
  land_smooth_bays(t, N, N, TV_WATER, w);
  land_smooth_bays(t, N, N, TV_THICKET, w);
  assert.equal(land_fill_pockets(t, N, N, new Uint8Array(N * N), null, w), 0);
  assert.deepEqual(rows(t), Array(N).fill('g'.repeat(N)));
  assert.deepEqual(rows(make(Array(N).fill('gw'.repeat(N / 2)))), Array(N).fill('gw'.repeat(N / 2)));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { water_new, water_pulls, water_scores, water_thresholds, water_mark, water_calibrate, water_ground, water_ponds, water_fords } from './realm-water.mjs';
import { NR, RW } from './realm-k.mjs';
import { blend_apply } from './realm-fields-spine.mjs';
import { slot_cells, realm_jit } from './realm-level-slot.mjs';
import { L_MEADOW, L_POND, L_ROCK, L_WOOD, L_WATER } from './realm-level-k.mjs';
import { dice_start, dice_int, dice_str, dice_end } from '../rules/dice.mjs';

const MIXED = new Int8Array(25);
const TRIES0 = new Uint8Array(25);

// slot 0 holds a fixed score table: the i-th cell of the slot scores 3 - i / 100, so the sorted order is the cell order
function slot0_scores(w) {
  const cells = new Int32Array(320);
  slot_cells(0, cells);
  for (let i = 0; i < 320; i++) w.score[cells[i]] = 3 - i / 100;
  return cells;
}

test('the pulls of a slot with no attempt are its biome\'s rules, blended', () => {
  const w = water_new();
  water_pulls(w, 5, TRIES0, MIXED);
  assert.equal(w.riv_s[0], 100);
  assert.equal(w.lake_s[3], 0.24);
  assert.equal(w.rivc[0], 100);
  assert.equal(w.poolc[5 * 80 + 5], 9);
  assert.equal(w.pondc[40 * 80 + 40], 0.38);
});

test('a score is the largest ratio and its kind is the river where it leads', () => {
  const w = water_new();
  water_pulls(w, 5, TRIES0, MIXED);
  const raw = { acc: new Float64Array(NR).fill(50), Z: new Float64Array(NR), E: new Float64Array(NR), M: new Float64Array(NR) };
  raw.acc[1] = 400;
  raw.Z[2] = 0.48;
  water_scores(w, raw);
  assert.equal(w.score[0], 0.5);
  assert.equal(w.kind[0], 1);
  assert.equal(w.score[1], 4);
  assert.equal(w.score[2], 0.48 / 0.24);
  assert.equal(w.kind[2], 2);
});

test('the threshold of a slot is the midpoint at its cap, never below 1', () => {
  const w = water_new();
  const cells = slot0_scores(w);
  water_thresholds(w, 5, TRIES0, MIXED);
  assert.equal(w.th_s[0], (w.score[cells[24]] + w.score[cells[25]]) / 2);
  assert.equal(w.th_s[1], 1);
});

// The reference's line (gen7/world.mjs:308-309) on a plain sorted array, where sc[-1] is undefined: the threshold it makes.
function reference_threshold(sc, k) {
  return Math.max(1, k < sc.length ? (sc[k - 1] + sc[k]) / 2 : 1);
}

test('a slot at attempt 16, 17 or 20 has the reference\'s threshold, NaN where the cap is 0 or less', () => {
  let nan = 0;
  let plain = 0;
  for (const t of [16, 17, 20]) {
    const tries = new Uint8Array(25).fill(t);
    for (let seed = 1; seed < 40; seed++) {
      const w = water_new();
      const cells = slot0_scores(w);
      water_thresholds(w, seed, tries, MIXED);
      const sc = Array.from(cells, (c) => w.score[c]).sort((a, b) => b - a);
      const k = Math.floor(0.08 * 320 * (1 + 0.2 * realm_jit(seed, 0, t, 'cap')));
      const want = reference_threshold(sc, k);
      assert.ok(Object.is(w.th_s[0], want), `seed ${seed} tries ${t}: k ${k}`);
      if (k < 1) nan++;
      else plain++;
    }
  }
  assert.ok(nan > 0 && plain > 0);
});

test('the cells at or above the threshold are water, with the kind of their score', () => {
  const w = water_new();
  slot0_scores(w);
  water_thresholds(w, 5, TRIES0, MIXED);
  const land = new Uint8Array(NR);
  const wkind = new Uint8Array(NR);
  w.kind.fill(2);
  water_mark(w, land, wkind);
  assert.equal(land[0], L_WATER);
  assert.equal(wkind[0], 2);
  assert.equal(land[6 * RW + 4], L_MEADOW);
  assert.equal(land[50 * RW + 50], L_MEADOW);
});

test('a NaN threshold is reached by no score: no water', () => {
  const w = water_new();
  w.score.fill(5);
  w.thc.fill(NaN);
  const land = new Uint8Array(NR);
  water_mark(w, land, new Uint8Array(NR));
  assert.equal(land.indexOf(L_WATER), -1);
});

test('wood and rock take their counts of the dry cells, by the thresholds of the slot', () => {
  const w = water_new();
  const F = new Float64Array(NR);
  const K = new Float64Array(NR);
  const cells = new Int32Array(320);
  slot_cells(0, cells);
  for (let i = 0; i < 320; i++) {
    F[cells[i]] = 1 - i / 320;
    K[cells[i]] = ((i * 37) % 320) / 320;
  }
  const land = new Uint8Array(NR);
  water_calibrate(w, F, K, land, MIXED);
  assert.equal(w.wt_s[0], (F[cells[79]] + F[cells[80]]) / 2);
  const below = [];
  for (let i = 0; i < 320; i++) if (F[cells[i]] < w.wt_s[0]) below.push(K[cells[i]]);
  below.sort((a, b) => b - a);
  assert.equal(w.rt_s[0], (below[47] + below[48]) / 2);
  water_ground(w, F, K, land);
  let wood = 0;
  let rock = 0;
  for (let i = 0; i < 320; i++) {
    wood += land[cells[i]] === L_WOOD ? 1 : 0;
    rock += land[cells[i]] === L_ROCK ? 1 : 0;
  }
  assert.ok(wood >= 80 - 20 && wood <= 80 + 20);
  assert.ok(rock > 0);
});

test('meadow that touches water at the pond moisture becomes pond edge', () => {
  const w = water_new();
  w.pondc.fill(0.38);
  const land = new Uint8Array(NR);
  land[10 * RW + 10] = L_WATER;
  const M = new Float64Array(NR).fill(0.5);
  M[10 * RW + 12] = 0.1;
  land[10 * RW + 12] = L_MEADOW;
  land[10 * RW + 11] = L_MEADOW;
  water_ponds(w, M, land);
  assert.equal(land[10 * RW + 11], L_POND);
  assert.equal(land[10 * RW + 12], L_MEADOW);
  assert.equal(land[8 * RW + 8], L_MEADOW);
});

test('fords stand where water runs one cell wide between banks, by the hash of the edge', () => {
  const land = new Uint8Array(NR);
  const x = 20;
  land[10 * RW + x] = L_WATER;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) land[(30 + dy) * RW + x + dx] = L_WATER;
  const ford = new Uint8Array(NR);
  const hit = (seed, X, Y) => dice_end(dice_int(dice_int(dice_str(dice_str(dice_int(dice_start(), seed), 'gen7'), 'ford'), X), Y)) % 100 < 28;
  let some = 0;
  for (let seed = 1; seed < 60; seed++) {
    ford.fill(0);
    water_fords(seed, land, ford);
    assert.equal(ford[10 * RW + x] === 1, hit(seed, x, 10));
    assert.equal(ford[30 * RW + x], 0);
    some += ford[10 * RW + x];
  }
  assert.ok(some > 5 && some < 30);
});

test('a lone water cell on the realm\'s edge is no ford: one bank is off the realm', () => {
  const land = new Uint8Array(NR);
  land[0] = L_WATER;
  const ford = new Uint8Array(NR);
  water_fords(3, land, ford);
  assert.equal(ford[0], 0);
});

// The ties below are the reference's (>=, <, >= at an equal pair of doubles): no seed's noise makes one, so a made case does.

test('a water cell whose river ratio equals its lake ratio is a river', () => {
  const w = water_new();
  water_pulls(w, 5, TRIES0, MIXED);
  const raw = { acc: new Float64Array(NR), Z: new Float64Array(NR), E: new Float64Array(NR), M: new Float64Array(NR) };
  raw.acc[0] = 50;
  raw.Z[0] = 0.12;
  water_scores(w, raw);
  assert.equal(w.score[0], 0.5);
  assert.equal(w.kind[0], 1);
});

test('wood takes a dry cell whose wildness equals the blended wood threshold, rock one whose rockiness equals the rock one', () => {
  const w = water_new();
  w.wt_s.fill(0.5);
  w.rt_s.fill(0.25);
  const wood = new Float64Array(NR);
  const rock = new Float64Array(NR);
  blend_apply(w.bl, w.wt_s, wood);
  blend_apply(w.bl, w.rt_s, rock);
  const F = new Float64Array(NR).fill(-1);
  const K = new Float64Array(NR).fill(-1);
  F[0] = wood[0];
  K[1] = rock[1];
  const land = new Uint8Array(NR);
  water_ground(w, F, K, land);
  assert.equal(land[0], L_WOOD);
  assert.equal(land[1], L_ROCK);
  assert.equal(land[2], L_MEADOW);
});

test('meadow beside water whose moisture equals the blended pond rule is pond edge', () => {
  const w = water_new();
  w.pondc.fill(0.38);
  const land = new Uint8Array(NR);
  land[10 * RW + 10] = L_WATER;
  land[10 * RW + 11] = L_MEADOW;
  const M = new Float64Array(NR);
  M[10 * RW + 11] = 0.38;
  water_ponds(w, M, land);
  assert.equal(land[10 * RW + 11], L_POND);
});

test('a slot with three dry cells takes at most two as wood: the count is clamped to one less than the dry cells', () => {
  const w = water_new();
  const F = new Float64Array(NR);
  const K = new Float64Array(NR);
  const cells = new Int32Array(320);
  slot_cells(0, cells);
  const land = new Uint8Array(NR).fill(L_WATER);
  for (let i = 0; i < 3; i++) {
    land[cells[i]] = L_MEADOW;
    F[cells[i]] = 0.9 - i * 0.2;
  }
  water_calibrate(w, F, K, land, MIXED);
  assert.equal(w.wt_s[0], (F[cells[1]] + F[cells[2]]) / 2);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { land_realm_new, land_realm, land_edit_e0 } from './realm.mjs';
import { NR, RW, RH } from './realm-k.mjs';
import { L_WATER } from './realm-level-k.mjs';
import { EDIT } from './realm-level-k.mjs';
import { SET_SEEDS } from '../data/sets.mjs';

const out = land_realm_new();
land_realm(SET_SEEDS[0], null, out);

test('the record holds a byte or a double a cell and the lists the region job adds, empty', () => {
  assert.equal(out.seed, SET_SEEDS[0]);
  for (const k of ['land', 'wkind', 'ford', 'level', 'coast', 'slot']) assert.equal(out[k].length, NR);
  for (const k of ['E', 'worn', 'line', 'M', 'T', 'F', 'K', 'acc', 'e0']) assert.equal(out[k].length, NR);
  assert.deepEqual([out.n_stairs, out.n_features, out.n_dests, out.n_trails], [0, 0, 0, 0]);
  assert.equal(out.slot_biome.length, 25);
  assert.equal(out.slot_biome[12], 0);
});

test('water is low and so are its neighbours; the coast is the rim; the slot of a cell is by its place', () => {
  let water = 0;
  for (let c = 0; c < NR; c++) {
    const x = c % RW;
    const y = (c / RW) | 0;
    assert.equal(out.coast[c], x === 0 || y === 0 || x === RW - 1 || y === RH - 1 ? 1 : 0);
    assert.equal(out.slot[c], ((y / 20) | 0) * 5 + ((x / 16) | 0));
    if (out.land[c] !== L_WATER) continue;
    water++;
    assert.equal(out.level[c], 0);
    if (x > 0) assert.equal(out.level[c - 1], 0);
    if (y < RH - 1) assert.equal(out.level[c + RW], 0);
  }
  assert.ok(water > 200 && water < NR / 4);
});

test('every level differs by at most one from a neighbour, and the cuts are in the levels', () => {
  for (let c = 0; c < NR - RW - 1; c++) {
    assert.ok(Math.abs(out.level[c] - out.level[c + 1]) <= 1);
    assert.ok(Math.abs(out.level[c] - out.level[c + RW]) <= 1);
  }
  assert.deepEqual(Array.from(out.level), Array.from(out.cuts.level));
});

test('e0 agrees with the level: a cell is raised where its height reaches e0', () => {
  for (let c = 0; c < NR; c++) {
    const want = out.land[c] === L_WATER ? 0 : out.level[c];
    const cut = out.e0[c] >= out.E[c] + 0.9;
    if (!cut) assert.equal(out.E[c] >= out.e0[c] ? 1 : 0, want);
  }
});

test('editing e0 moves a cell one EDIT past its height when its level disagrees', () => {
  const r = land_realm_new();
  r.land.fill(0);
  r.level[5] = 1;
  r.E.fill(0.5);
  r.e0.fill(0.5);
  r.e0[5] = 0.9;
  r.e0[6] = 0.1;
  r.land[7] = L_WATER;
  land_edit_e0(r);
  assert.equal(r.e0[5], 0.5 - EDIT);
  assert.equal(r.e0[6], 0.5 + EDIT);
  assert.equal(r.e0[7], 0.5 + EDIT);
  assert.equal(r.e0[8], 0.5 + EDIT);
});

test('a second call on the same record gives the same land, and tries move the water', () => {
  const again = land_realm_new();
  land_realm(SET_SEEDS[0], null, again);
  assert.deepEqual(Array.from(again.land), Array.from(out.land));
  assert.deepEqual(Array.from(again.e0), Array.from(out.e0));
  const t = new Uint8Array(25).fill(3);
  land_realm(SET_SEEDS[0], t, again);
  assert.equal(again.tries[7], 3);
  assert.notDeepEqual(Array.from(again.land), Array.from(out.land));
  land_realm(SET_SEEDS[0], null, again);
  assert.deepEqual(Array.from(again.land), Array.from(out.land));
});

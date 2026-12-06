// Unit tests of the window readers of the gates (gates-tiles.mjs). Run: node --test src/land/gates-tiles.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { gate_at, gate_walk, gate_put, gate_region } from './gates-tiles.mjs';
import {
  TV_GRASS, TV_SAND, TV_PATH, TV_WATER, TV_DEEP, TV_CLIFF, TV_THICKET, TV_SCRUB, TV_LITTER, TV_FORD, TV_BRIDGE,
} from './terrain-k.mjs';
import { RW, RH } from './realm-k.mjs';
import { GX0, GY0, W, H, plain_ctx, gates_kit, window_of, at, fill_rect } from './gates-fixture.test.mjs';

function kit(t, ford = null) {
  const { K } = gates_kit();
  K.t = t;
  K.gx0 = GX0;
  K.gy0 = GY0;
  K.ford = ford;
  return K;
}

test('gate_at reads the window by world tile and answers -1 outside it', () => {
  const t = window_of(TV_SAND);
  const K = kit(t);
  assert.equal(gate_at(K, t, GX0, GY0), TV_SAND);
  assert.equal(gate_at(K, t, GX0 + W - 1, GY0 + H - 1), TV_SAND);
  assert.equal(gate_at(K, t, GX0 - 1, GY0), -1);
  assert.equal(gate_at(K, t, GX0, GY0 + H), -1);
});

test('walking ground: grass, sand, path, scrub, and everything from litter up (ford, bridge)', () => {
  const t = window_of();
  const K = kit(t);
  for (const v of [TV_GRASS, TV_SAND, TV_PATH, TV_SCRUB, TV_LITTER, TV_FORD, TV_BRIDGE]) {
    t[at(GX0 + 5, GY0 + 5)] = v;
    assert.ok(gate_walk(K, t, GX0 + 5, GY0 + 5), 'terrain ' + v);
  }
  for (const v of [TV_WATER, TV_DEEP, TV_THICKET]) {
    t[at(GX0 + 5, GY0 + 5)] = v;
    assert.ok(!gate_walk(K, t, GX0 + 5, GY0 + 5), 'terrain ' + v);
  }
  assert.ok(!gate_walk(K, t, GX0 - 1, GY0));
});

test('a cliff walks only with cliff on all four sides', () => {
  const t = window_of();
  const K = kit(t);
  fill_rect(t, GX0 + 4, GY0 + 4, GX0 + 7, GY0 + 7, TV_CLIFF);
  assert.ok(gate_walk(K, t, GX0 + 5, GY0 + 5));
  assert.ok(!gate_walk(K, t, GX0 + 4, GY0 + 5));
  assert.ok(!gate_walk(K, t, GX0 + 5, GY0 + 4));
});

test('put lays the ground and marks the gate; it refuses cliff, deep water and tiles outside the window', () => {
  const t = window_of(TV_THICKET);
  const K = kit(t);
  assert.equal(gate_put(K, GX0 + 10, GY0 + 10, TV_PATH), true);
  assert.equal(t[at(GX0 + 10, GY0 + 10)], TV_PATH);
  assert.equal(K.gate[at(GX0 + 10, GY0 + 10)], 1);
  t[at(GX0 + 11, GY0 + 10)] = TV_CLIFF;
  t[at(GX0 + 12, GY0 + 10)] = TV_DEEP;
  assert.equal(gate_put(K, GX0 + 11, GY0 + 10, TV_GRASS), false);
  assert.equal(gate_put(K, GX0 + 12, GY0 + 10, TV_GRASS), false);
  assert.equal(gate_put(K, GX0 - 1, GY0, TV_GRASS), false);
  assert.equal(t[at(GX0 + 11, GY0 + 10)], TV_CLIFF);
});

test('put turns water to ford only where the stream mask says so', () => {
  const t = window_of(TV_WATER);
  const ford = new Uint8Array(W * H);
  ford[at(GX0 + 3, GY0 + 3)] = 1;
  const K = kit(t, ford);
  gate_put(K, GX0 + 3, GY0 + 3, TV_GRASS);
  gate_put(K, GX0 + 4, GY0 + 3, TV_GRASS);
  assert.equal(t[at(GX0 + 3, GY0 + 3)], TV_FORD);
  assert.equal(t[at(GX0 + 4, GY0 + 3)], TV_GRASS);
});

test('put refuses a tile in the coast band', () => {
  const { K } = gates_kit();
  K.t = window_of(TV_THICKET);
  K.gx0 = 10;   // world tile (10 + 5, 600): 15 tiles from the west border line at 24, so inside the band
  K.gy0 = 600;
  assert.equal(gate_put(K, 15, 605, TV_GRASS), false);
  assert.equal(gate_put(K, 60, 605, TV_GRASS), true);
});

test('gate_region answers the record of the region a world cell is in, null outside the realm', () => {
  const C = plain_ctx();
  assert.ok(gate_region(C, 40, 50) !== null);
  assert.equal(gate_region(C, 40, 50), gate_region(C, 33, 41));
  assert.equal(gate_region(C, -1, 5), null);
  assert.equal(gate_region(C, RW, 5), null);
  assert.equal(gate_region(C, 5, RH), null);
});

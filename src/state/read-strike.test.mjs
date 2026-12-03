// Unit test of the strike reads for the aimed tile. Run: node --test src/state/read-strike.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { strike_new, strike_ps_set, strike_stray_set } from './strike.mjs';
import { strike_warned_tile, strike_stray_tile } from './read-strike.mjs';
import { SCOPE_MAP, SCOPE_PLACE } from '../data/strike.mjs';

const CELL = 12;

test('no strike waiting: neither read answers', () => {
  const s = strike_new();
  const out = { x: -1, y: -1 };
  assert.equal(strike_warned_tile(s, CELL, out), 0);
  assert.equal(strike_stray_tile(s, CELL, out), 0);
  assert.deepEqual(out, { x: -1, y: -1 });
});

test('a warned strike answers with its tile, for its own place only', () => {
  const s = strike_new();
  strike_ps_set(s, CELL, 5, 7, 40, 0);
  const out = { x: 0, y: 0 };
  assert.equal(strike_warned_tile(s, CELL, out), 1);
  assert.deepEqual(out, { x: 5, y: 7 });
  assert.equal(strike_warned_tile(s, CELL + 1, out), 0);
  assert.equal(strike_stray_tile(s, CELL, out), 0);
});

test('a stray aimed at his tile in this place answers with that tile', () => {
  const s = strike_new();
  strike_stray_set(s, 40, SCOPE_PLACE, CELL, 3, 4);
  const out = { x: 0, y: 0 };
  assert.equal(strike_stray_tile(s, CELL, out), 1);
  assert.deepEqual(out, { x: 3, y: 4 });
  assert.equal(strike_stray_tile(s, CELL + 1, out), 0);
  assert.equal(strike_warned_tile(s, CELL, out), 0);
});

test('a stray aimed at the map is not a tile of a place', () => {
  const s = strike_new();
  strike_stray_set(s, 40, SCOPE_MAP, CELL, 0, 0);
  assert.equal(strike_stray_tile(s, CELL, { x: 0, y: 0 }), 0);
});

test('both waiting: each read answers with its own tile', () => {
  const s = strike_new();
  strike_ps_set(s, CELL, 5, 7, 40, 0);
  strike_stray_set(s, 41, SCOPE_PLACE, CELL, 3, 4);
  const w = { x: 0, y: 0 };
  const y = { x: 0, y: 0 };
  assert.equal(strike_warned_tile(s, CELL, w), 1);
  assert.equal(strike_stray_tile(s, CELL, y), 1);
  assert.deepEqual(w, { x: 5, y: 7 });
  assert.deepEqual(y, { x: 3, y: 4 });
});

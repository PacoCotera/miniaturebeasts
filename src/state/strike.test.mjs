// Unit test of the strike reads for the aimed tile. Run: node --test src/state/strike.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  strike_new, strike_ps_set, strike_stray_set, strike_warned_tile, strike_stray_tile, strike_ms_set, strike_ms_clear, strike_ms_cell,
  strike_stray_map_cell,
} from './strike.mjs';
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
  strike_ps_set(s, { cell: CELL, x: 5, y: 7, at: 40, peak: 0 });
  const out = { x: 0, y: 0 };
  assert.equal(strike_warned_tile(s, CELL, out), 1);
  assert.deepEqual(out, { x: 5, y: 7 });
  assert.equal(strike_warned_tile(s, CELL + 1, out), 0);
  assert.equal(strike_stray_tile(s, CELL, out), 0);
});

test('a stray aimed at his tile in this place answers with that tile', () => {
  const s = strike_new();
  strike_stray_set(s, { at: 40, scope: SCOPE_PLACE, cell: CELL, x: 3, y: 4 });
  const out = { x: 0, y: 0 };
  assert.equal(strike_stray_tile(s, CELL, out), 1);
  assert.deepEqual(out, { x: 3, y: 4 });
  assert.equal(strike_stray_tile(s, CELL + 1, out), 0);
  assert.equal(strike_warned_tile(s, CELL, out), 0);
});

test('a stray aimed at the map is not a tile of a place', () => {
  const s = strike_new();
  strike_stray_set(s, { at: 40, scope: SCOPE_MAP, cell: CELL, x: 0, y: 0 });
  assert.equal(strike_stray_tile(s, CELL, { x: 0, y: 0 }), 0);
});

test('both waiting: each read answers with its own tile', () => {
  const s = strike_new();
  strike_ps_set(s, { cell: CELL, x: 5, y: 7, at: 40, peak: 0 });
  strike_stray_set(s, { at: 41, scope: SCOPE_PLACE, cell: CELL, x: 3, y: 4 });
  const w = { x: 0, y: 0 };
  const y = { x: 0, y: 0 };
  assert.equal(strike_warned_tile(s, CELL, w), 1);
  assert.equal(strike_stray_tile(s, CELL, y), 1);
  assert.deepEqual(w, { x: 5, y: 7 });
  assert.deepEqual(y, { x: 3, y: 4 });
});

test('the map reads the cell its warned strike waits for, and the cell a stray aimed at his cell does, or -1', () => {
  const s = strike_new();
  assert.equal(strike_ms_cell(s), -1);
  assert.equal(strike_stray_map_cell(s), -1);
  strike_ms_set(s, 197, 40);
  assert.equal(strike_ms_cell(s), 197);
  strike_ms_clear(s);
  assert.equal(strike_ms_cell(s), -1);
  strike_stray_set(s, { at: 41, scope: SCOPE_MAP, cell: 196, x: 0, y: 0 });
  assert.equal(strike_stray_map_cell(s), 196);
  strike_stray_set(s, { at: 41, scope: SCOPE_PLACE, cell: 196, x: 3, y: 4 });   // aimed at his tile of the place: not the map's
  assert.equal(strike_stray_map_cell(s), -1);
});

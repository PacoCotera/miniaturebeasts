import test from 'node:test';
import assert from 'node:assert/strict';
import { blend_new, blend_fill, blend_apply, fields_spined } from './realm-fields-spine.mjs';
import { land_fields_new } from './realm-fields.mjs';
import { NR } from './realm-k.mjs';

test('the blend table: an inner cell is its own slot, a cell at a border blends over two cells', () => {
  const bl = blend_new();
  blend_fill(bl);
  // cell (8, 8): slot 0, no neighbour within two cells
  const c = 8 * 80 + 8;
  assert.deepEqual(Array.from(bl.w.slice(4 * c, 4 * c + 4)), [1, 0, 0, 0]);
  assert.equal(bl.idx[4 * c], 0);
  // cell (15, 0): 0.5 cells from the border with slot 1: share 0.5 * (1 - smooth(0.25)) = 0.421875
  const e = 15;
  assert.equal(bl.w[4 * e + 1], 0.421875);
  assert.equal(bl.w[4 * e], 0.578125);
  assert.equal(bl.idx[4 * e + 1], 1);
  // the four weights of every cell add up to 1 within rounding, and the corner cell (15, 19) blends four slots
  const k = (19 * 80 + 15) * 4;
  assert.deepEqual(Array.from(bl.idx.slice(k, k + 4)), [0, 1, 5, 6]);
  for (let c2 = 0; c2 < NR; c2++) assert.ok(Math.abs(bl.w[4 * c2] + bl.w[4 * c2 + 1] + bl.w[4 * c2 + 2] + bl.w[4 * c2 + 3] - 1) < 1e-12);
});

test('blend_apply weighs the four slot values; a flat height has no range to draw', () => {
  const bl = blend_new();
  blend_fill(bl);
  const vals = new Float64Array(25).fill(3);
  const out = new Float64Array(NR);
  blend_apply(bl, vals, out);
  assert.ok(out.every((v) => Math.abs(v - 3) < 1e-12));
  const f = land_fields_new();
  const E = new Float64Array(NR).fill(0.5);
  const res = new Float64Array(NR);
  fields_spined(f, E, res);
  assert.deepEqual(Array.from(res), Array.from(E));
  assert.equal(f.slot_q[12], 0.5);
});

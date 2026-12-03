import test from 'node:test';
import assert from 'node:assert/strict';
import { land_shore_value, land_is_sea, land_sand_width, land_shore_seed, SHORE_NONE, SHORE_VALUE, SHORE_DEEP, SHORE_A } from './shore.mjs';
import { land_cell_idx } from './ctx-cells.mjs';
import { RW, NR } from './realm-k.mjs';
import { CW, CH } from './levels-k.mjs';
import { fixture } from './ctx-fixture.test.mjs';

// The first cell by a test: [cx, cy] of a cell for which pred(cx, cy) holds, or null.
function find_cell(pred) {
  for (let c = 0; c < NR; c++) if (pred(c % RW, (c / RW) | 0)) return [c % RW, (c / RW) | 0];
  return null;
}

// A land cell with a wide cell to its east.
const beside_wide = (C, x, y) => C.wideC[land_cell_idx(x, y)] === 0 && x + 1 < RW && C.wideC[land_cell_idx(x + 1, y)] === 1;

test('a ford cell has no shore (code NONE, NaN)', () => {
  const C = fixture();
  const ford = find_cell((x, y) => C.fordC[land_cell_idx(x, y)] === 1);
  if (ford === null) return;
  const out = new Float64Array(1);
  assert.equal(land_shore_value(C, ford[0] * CW + 5, ford[1] * CH + 5, out), SHORE_NONE);
  assert.ok(Number.isNaN(out[0]));
});

test('deep inside wide water the value is Infinity (code DEEP); at the seam it is a number', () => {
  const C = fixture();
  const out = new Float64Array(1);
  const deep = find_cell((x, y) => x > 2 && y > 2 && x < RW - 3 && y < 97 && C.wideC[land_cell_idx(x, y)] === 1
    && [-1, 0, 1].every((j) => [-1, 0, 1].every((i) => C.wideC[land_cell_idx(x + i, y + j)] === 1)));
  if (deep !== null) {
    assert.equal(land_shore_value(C, deep[0] * CW + 12, deep[1] * CH + 14, out), SHORE_DEEP);
    assert.equal(out[0], Infinity);
  }
  const seam = find_cell((x, y) => beside_wide(C, x, y) && C.landC[land_cell_idx(x, y)] !== 4);
  assert.notEqual(seam, null);
  const code = land_shore_value(C, seam[0] * CW + CW - 1, seam[1] * CH + 14, out);
  assert.equal(code, SHORE_VALUE);
  assert.ok(Math.abs(out[0]) <= SHORE_A + 1);
});

test('land far from any wide water has no shore', () => {
  const C = fixture();
  const span = [-2, -1, 0, 1, 2];
  const dry = (x, y) => span.every((j) => span.every((i) => C.landC[land_cell_idx(x + i, y + j)] !== 4));
  const far = find_cell((x, y) => x > 3 && y > 3 && x < RW - 4 && y < 95 && dry(x, y));
  assert.notEqual(far, null);
  const out = new Float64Array(1);
  assert.equal(land_shore_value(C, far[0] * CW + 12, far[1] * CH + 14, out), SHORE_NONE);
  assert.equal(land_is_sea(C, far[0] * CW + 12, far[1] * CH + 14), 0);
});

test('the sand strip is 2 or 3 tiles wide, in runs of 3 tiles', () => {
  const C = fixture();
  for (let g = 0; g < 60; g++) assert.ok([2, 3].includes(land_sand_width(C, g, 17)));
  assert.equal(land_sand_width(C, 30, 17), land_sand_width(C, 32, 19));
});

test('a new seed forgets the tables: the same seed answers the same again', () => {
  const C = fixture();
  const out = new Float64Array(1);
  const seam = find_cell((x, y) => beside_wide(C, x, y));
  const code = land_shore_value(C, seam[0] * CW + CW - 3, seam[1] * CH + 9, out);
  const v = out[0];
  const salt = C.sh_salt;
  land_shore_seed(C, 2);
  assert.notEqual(C.sh_salt, salt);
  land_shore_seed(C, 1);
  assert.equal(C.sh_salt, salt);
  assert.equal(land_shore_value(C, seam[0] * CW + CW - 3, seam[1] * CH + 9, out), code);
  assert.equal(out[0], v);
});

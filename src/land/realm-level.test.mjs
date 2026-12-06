import test from 'node:test';
import assert from 'node:assert/strict';
import { level_close, level_saddle, level_fix_saddles, zones_new, level_zones, level_work_new, level_merge_small, level_join_south, level_slot_lines, level_cells } from './realm-level.mjs';
import { NR, RW } from './realm-k.mjs';
import { L_WATER } from './realm-level-k.mjs';

// a 12 x 12 grid of levels by hand
function grid12(rows) {
  const lv = new Uint8Array(144);
  for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) lv[y * 12 + x] = rows[y] && rows[y][x] >= '0' ? rows[y].charCodeAt(x) - 48 : 0;
  return lv;
}

const rows_of = (lv) => Array.from({ length: 12 }, (_, y) => Array.from(lv.subarray(y * 12, y * 12 + 12)).join(''));

test('the closure lowers a cell that stands more than one above a neighbour, even a corner one', () => {
  const lv = new Uint8Array(144);
  lv[5 * 12 + 5] = 3;
  lv[0] = 2;
  level_close(lv, 12, 12);
  assert.equal(lv[5 * 12 + 5], 1);
  assert.equal(lv[0], 1);
  assert.equal(lv.reduce((a, b) => a + b, 0), 2);
});

test('the closure takes the corner neighbours: the diagonal of a 3 gets to 1', () => {
  const lv = new Uint8Array(144);
  lv[4 * 12 + 4] = 1;
  lv[5 * 12 + 5] = 2;
  level_close(lv, 12, 12);
  assert.equal(lv[5 * 12 + 5], 1);
  assert.equal(lv[4 * 12 + 4], 1);
});

test('a saddle is equal diagonals with different sides, and fixing lowers the larger-index cell of the higher pair', () => {
  const lv = grid12(['', '', '', '', '', '     10', '     01']);
  assert.equal(level_saddle(lv, 5 * 12 + 5, 12), true);
  assert.equal(level_saddle(lv, 5 * 12 + 4, 12), false);
  level_fix_saddles(lv, 12, 12);
  assert.equal(level_saddle(lv, 5 * 12 + 5, 12), false);
  assert.equal(lv[6 * 12 + 6], 0);
  assert.equal(lv[5 * 12 + 5], 1);
});

test('the other saddle lowers the second row\'s first cell', () => {
  const lv = grid12(['', '', '', '', '', '     01', '     10']);
  level_fix_saddles(lv, 12, 12);
  assert.equal(lv[6 * 12 + 5], 0);
  assert.equal(lv[5 * 12 + 6], 1);
});

test('zones are 4-connected groups of walkable cells of one level, in cell order, each a run of its cells', () => {
  const lv = grid12(['110000', '110000', '000011', '000011']);
  const ok = new Uint8Array(144).fill(1);
  ok[3] = 0;
  const Z = zones_new(144);
  level_zones(Z, ok, lv, 12, 12);
  assert.equal(Z.id[0], 0);
  assert.equal(Z.lv[0], 1);
  assert.equal(Z.count[0], 4);
  assert.deepEqual(Array.from(Z.cells.subarray(0, 4)), [0, 1, 12, 13]);
  assert.equal(Z.id[3], -1);
  assert.equal(Z.id[2], 1);
  assert.equal(Z.lv[1], 0);
});

test('a small zone whose neighbours share one level takes it; a zone of four stays', () => {
  const lv = grid12(['', '', '  1', '', '', '', '', '        11', '        11']);
  const land = new Uint8Array(144);
  const ford = new Uint8Array(144);
  const wk = level_work_new();
  level_merge_small(wk, land, ford, lv, 12, 12, 4);
  assert.equal(lv[2 * 12 + 2], 0);
  assert.equal(lv[7 * 12 + 8], 1);
  assert.equal(rows_of(lv)[8], '000000001100');
});

test('a small raised zone beside water does not take a neighbour\'s level upward', () => {
  const lv = grid12(['', '', '  1']);
  const land = new Uint8Array(144);
  land[2 * 12 + 4] = L_WATER;
  const ford = new Uint8Array(144);
  const wk = level_work_new();
  level_merge_small(wk, land, ford, lv, 12, 12, 4);
  assert.equal(lv[2 * 12 + 2], 0);
});

test('a low zone beside water and a raised one stays: to is not 0 and wet', () => {
  const lv = grid12(['1111', '1  1', '1111']);
  lv[12 + 1] = 0;
  const land = new Uint8Array(144);
  land[12 + 3] = L_WATER;
  const wk = level_work_new();
  level_merge_small(wk, land, new Uint8Array(144), lv, 12, 12, 4);
  assert.equal(lv[12 + 1], 0);
});

// the realm's levels for the join: a slot's window is 16 x 20 in the first rows of the realm
function realm_with(level_at) {
  const lv = new Uint8Array(NR);
  for (const [x, y] of level_at) lv[y * RW + x] = 1;
  return lv;
}

test('a raised zone with no south face in its slot is lowered', () => {
  const cells = [];
  for (let y = 17; y < 20; y++) for (let x = 3; x < 9; x++) cells.push([x, y]);
  const lv = realm_with(cells);
  level_join_south(level_work_new(), new Uint8Array(NR), new Uint8Array(NR), lv);
  assert.equal(lv[18 * RW + 5], 0);
});

test('a raised block with a south face stays', () => {
  const cells = [];
  for (let y = 5; y < 9; y++) for (let x = 3; x < 9; x++) cells.push([x, y]);
  const lv = realm_with(cells);
  level_join_south(level_work_new(), new Uint8Array(NR), new Uint8Array(NR), lv);
  assert.equal(lv[6 * RW + 5], 1);
});

test('of two groups with no south face between them, the smaller takes the larger\'s level', () => {
  const cells = [];
  for (let y = 5; y < 20; y++) for (let x = 0; x < 16; x++) cells.push([x, y]);
  const lv = realm_with(cells);
  level_join_south(level_work_new(), new Uint8Array(NR), new Uint8Array(NR), lv);
  assert.equal(lv[2 * RW + 8], 1);
  assert.equal(lv[10 * RW + 8], 1);
});

test('the raising height of a slot is the quantile of its dry heights, and a cell is raised at or above it', () => {
  const wk = level_work_new();
  const Eh = new Float64Array(NR);
  for (let c = 0; c < NR; c++) Eh[c] = (c % 997) / 997;
  const land = new Uint8Array(NR);
  const out = new Float64Array(25);
  level_slot_lines(wk, 1, new Uint8Array(25), Eh, land, out);
  const vals = [];
  for (let y = 0; y < 20; y++) for (let x = 0; x < 16; x++) vals.push(Eh[y * RW + x]);
  vals.sort((a, b) => a - b);
  assert.equal(out[0], vals[Math.floor(0.7 * 319)]);
  const e0c = new Float64Array(NR).fill(out[0]);
  const lv = new Uint8Array(NR);
  land[3 * RW + 3] = L_WATER;
  level_cells(land, Eh, e0c, lv);
  assert.equal(lv[3 * RW + 3], 0);
  assert.equal(lv[2 * RW + 2], 0);
  assert.equal(lv[3 * RW + 4], 0);
  assert.equal(lv[50 * RW + 50], Eh[50 * RW + 50] >= out[0] ? 1 : 0);
});

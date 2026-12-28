// Unit tests of a cell's terrain (cell.mjs) on the reference's cells of seed 1: a checksum (FNV-1a over the bytes) of each array of
// cellTerrain's answer, made by the reference itself. tools/land/check-terrain-3.mjs compares every byte on the 48 seeds. Run:
// node --test src/land/cell.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_cell, land_cell_slot } from './cell.mjs';
import { CELL_W, CELL_H, LAND_W, LAND_H } from './cell-k.mjs';
import { kit, fnv } from './window-fixture.test.mjs';

const { C } = kit();

// [X, Y, terrain, top, raised, tops, ways up]: the cell's checksums and the tiles with a top
const CELLS = [
  [43, 33, 3534404107, 1219381444, 2099296589, 407, 0],   // the Hills' or the Tallwood's slot since lands-open-two (the patched reference)
  [3, 29, 621870835, 2862239803, 1263655099, 521, 1],
  [67, 55, 4285406617, 3824510287, 1175905160, 24, 0],
  [1, 95, 1786176600, 1391017653, 4131377269, 0, 0],
];

function sums(c) {
  return [fnv(c.terrain), fnv(c.top), fnv(c.land.raised), c.top.reduce((a, v) => a + (v === 0 ? 0 : 1), 0), c.wayups.n];
}

test('a cell is the reference cell: terrain, tops, the raised land and the ways up', () => {
  for (const [X, Y, ...want] of CELLS) {
    const c = land_cell(C, X, Y);
    assert.deepEqual(sums(c), want, `cell ${X},${Y}`);
    assert.equal(c.x0, X * 24 - 1);
    assert.equal(c.y0, Y * 28 - 1);
    assert.equal(c.w, CELL_W);
    assert.equal(c.h, CELL_H);
    assert.equal(c.land.w, LAND_W);
    assert.equal(c.land.h, LAND_H);
  }
});

test('the way up of the cell (3, 29) is the reference\'s, in world tiles', () => {
  const c = land_cell(C, 3, 29);
  assert.deepEqual([c.wayups.x[0], c.wayups.y[0], c.wayups.w[0], c.wayups.h[0]], [88, 836, 2, 1]);
  assert.equal(c.falls.n, 0);
  assert.equal(c.banks.n, 0);
});

test('a cell read again is read from its slot; a cell in its slot is made again, with the same answer', () => {
  const first = land_cell(C, 3, 29);
  const made = C.cell_made;
  assert.equal(land_cell(C, 3, 29), first);
  assert.equal(C.cell_made, made);
  assert.equal(land_cell_slot(3, 29, C.cell_tags.length), land_cell_slot(40, 28, C.cell_tags.length), 'a cell that shares the slot');
  land_cell(C, 40, 28);
  assert.equal(C.cell_made, made + 1);
  const again = land_cell(C, 3, 29);
  assert.equal(C.cell_made, made + 2);
  assert.deepEqual(sums(again), [621870835, 2862239803, 1263655099, 521, 1]);
});

test('the slot of a cell is inside the cache for every cell, beyond the realm too', () => {
  for (const [X, Y] of [[-1, -1], [-3, 7], [80, 100], [0, 0], [79, 99]]) {
    const s = land_cell_slot(X, Y, 128);
    assert.ok(s >= 0 && s < 128 && Number.isInteger(s));
  }
});

test('no cell of these asked for more list room than a cell has', () => {
  assert.equal(C.cell_over, 0);
});

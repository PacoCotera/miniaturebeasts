import test from 'node:test';
import assert from 'node:assert/strict';
import { grid_make, gx, gy, in_grid, nb_at, cheb, nb_any } from './features-grid.mjs';

const g = grid_make(5, 4);

test('the grid knows its size, columns and rows', () => {
  assert.equal(g.nr, 20);
  assert.equal(gx(g, 13), 3);
  assert.equal(gy(g, 13), 2);
  assert.equal(in_grid(g, 4, 3), true);
  assert.equal(in_grid(g, 5, 0), false);
  assert.equal(in_grid(g, 0, -1), false);
});

test('neighbours come north, east, south, west, and -1 off the edge', () => {
  assert.deepEqual([0, 1, 2, 3].map((k) => nb_at(g, 7, k)), [2, 8, 12, 6]);
  assert.deepEqual([0, 1, 2, 3].map((k) => nb_at(g, 0, k)), [-1, 1, 5, -1]);
  assert.deepEqual([0, 1, 2, 3].map((k) => nb_at(g, 19, k)), [14, -1, -1, 18]);
  assert.equal(nb_at(g, 9, 1), -1);
  assert.equal(nb_at(g, 10, 3), -1);
});

test('the Chebyshev distance of two cells', () => {
  assert.equal(cheb(g, 0, 19), 4);
  assert.equal(cheb(g, 6, 6), 0);
  assert.equal(cheb(g, 6, 12), 1);
  assert.equal(cheb(g, 5, 14), 4);
});

test('nb_any finds a set byte among the four neighbours only', () => {
  const bytes = new Uint8Array(20);
  bytes[12] = 1;
  assert.equal(nb_any(g, 7, bytes), true);
  assert.equal(nb_any(g, 6, bytes), false);
  assert.equal(nb_any(g, 13, bytes), true);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { in_realm, cmap_new, cmap_find, cmap_add, cmap_clear, cmap_cell, hset_new, hset_reset, hset_has,
    hset_add } from './levels-window-cmap.mjs';

test('a cell map finds what was added and gives its cell back', () => {
  const m = cmap_new(5);
  assert.equal(cmap_find(m, 3, 4), -1);
  const s = cmap_add(m, 3, 4);
  assert.equal(cmap_find(m, 3, 4), s);
  const c = [0, 0];
  cmap_cell(m, s, c);
  assert.deepEqual(c, [3, 4]);
  assert.equal(cmap_find(m, -3, 9), -1);
});

test('the map is emptied when an add finds more than the limit, as the reference does', () => {
  const m = cmap_new(2);
  for (let k = 0; k < 3; k++) cmap_add(m, k, 0);
  assert.ok(cmap_find(m, 0, 0) >= 0);
  assert.equal(m.n, 3);
  const s = cmap_add(m, 9, 9);
  assert.equal(s, 0);
  assert.equal(cmap_find(m, 0, 0), -1);
  cmap_clear(m);
  assert.equal(cmap_find(m, 9, 9), -1);
});

test('cells outside the realm may be kept a margin out', () => {
  assert.equal(in_realm(0, 0), true);
  assert.equal(in_realm(-1, 0), false);
  const m = cmap_new(3);
  const s = cmap_add(m, -2, -2);
  assert.equal(cmap_find(m, -2, -2), s);
});

test('a tile set forgets all by one reset', () => {
  const h = hset_new(4);
  hset_add(h, 77);
  hset_add(h, 12345);
  assert.equal(hset_has(h, 77), true);
  assert.equal(hset_has(h, 78), false);
  hset_reset(h);
  assert.equal(hset_has(h, 77), false);
  hset_add(h, 77);
  assert.equal(hset_has(h, 77), true);
});

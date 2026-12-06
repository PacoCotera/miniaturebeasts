import test from 'node:test';
import assert from 'node:assert/strict';
import { cache_slot, cell_key, land_tile_new, land_tile_seed, land_tile_fields } from './levels-field-tile.mjs';
import { CELL_TILES } from './levels-k.mjs';

test('the key is the reference one and a slot is the key mod the slots, for a negative key too', () => {
  assert.equal(cell_key(0, 0), 8008);
  assert.equal(cell_key(3, 5), 11013);
  assert.equal(cache_slot(17, 16), 1);
  assert.equal(cache_slot(-1, 16), 15);
});

test('a cell read twice gives the same numbers, and a cell evicted and read again too', () => {
  const T = land_tile_new(2);
  land_tile_seed(T, 7);
  const base = land_tile_fields(T, 10, 10);
  const first = T.height.slice(base, base + CELL_TILES);
  for (let k = 0; k < 6; k++) land_tile_fields(T, 20 + k, 30);
  const again = land_tile_fields(T, 10, 10);
  assert.deepEqual(T.height.slice(again, again + CELL_TILES), first);
});

test('the numbers are single precision', () => {
  const T = land_tile_new(4);
  land_tile_seed(T, 7);
  const base = land_tile_fields(T, 40, 50);
  for (let k = 0; k < CELL_TILES; k++) {
    assert.equal(Math.fround(T.height[base + k]), T.height[base + k]);
    assert.ok(T.height[base + k] >= 0 && T.height[base + k] <= 1);
  }
});

test('a new seed empties the cache', () => {
  const T = land_tile_new(4);
  land_tile_seed(T, 7);
  const a = land_tile_fields(T, 40, 50);
  const one = T.height[a + 100];
  land_tile_seed(T, 9);
  const b = land_tile_fields(T, 40, 50);
  assert.notEqual(T.height[b + 100], one);
});

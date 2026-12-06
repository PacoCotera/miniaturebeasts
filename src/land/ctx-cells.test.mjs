import test from 'node:test';
import assert from 'node:assert/strict';
import { land_cell_idx, land_wide_at, land_water_at } from './ctx-cells.mjs';
import { RW, RH, NR } from './realm-k.mjs';
import { L_WATER, L_MEADOW } from './realm-level-k.mjs';

test('a cell outside the realm reads the nearest cell inside it', () => {
  assert.equal(land_cell_idx(3, 4), 4 * RW + 3);
  assert.equal(land_cell_idx(-5, -1), 0);
  assert.equal(land_cell_idx(RW + 9, RH + 9), NR - 1);
  assert.equal(land_cell_idx(RW + 9, 2), 2 * RW + RW - 1);
});

test('wide water is water that is no ford; any water is water', () => {
  const C = { wideC: new Uint8Array(NR), landC: new Uint8Array(NR).fill(L_MEADOW) };
  C.wideC[land_cell_idx(5, 5)] = 1;
  C.landC[land_cell_idx(5, 5)] = L_WATER;
  C.landC[land_cell_idx(6, 5)] = L_WATER;
  assert.equal(land_wide_at(C, 5, 5), true);
  assert.equal(land_wide_at(C, 6, 5), false);
  assert.equal(land_water_at(C, 6, 5), true);
  assert.equal(land_water_at(C, 7, 5), false);
  assert.equal(land_water_at(C, -4, -4), false);
});

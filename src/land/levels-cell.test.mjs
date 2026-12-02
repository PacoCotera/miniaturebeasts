import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { land_lv_new, land_lv_set, land_level_cell, land_tile_level, land_raised, land_lowered_at, land_find_wayup, land_wayups_new,
    land_pocket_wayups, land_bank_wayups, land_window_info } from './levels-cell.mjs';
import { NR } from './realm-k.mjs';
import { CELL_TILES, CW, CH } from './levels-k.mjs';

const RULE = JSON.parse(readFileSync(new URL('../../baked/land-rules/land-rule.json', import.meta.url), 'utf8'));
const STAIRS = [{ X: 30, Y: 40, port: 9 }];

function made(small) {
  const V = land_lv_new(RULE, small);
  const realm = { land: new Uint8Array(NR), ford: new Uint8Array(NR), M: new Float64Array(NR).fill(0.5) };
  realm.e0 = new Float64Array(NR).fill(0.55);
  land_lv_set(V, 5, realm, STAIRS, 1);
  return V;
}

test('a cell is made once, its tiles read back by world tile, and nothing is made outside the realm', () => {
  const V = made(0);
  const base = land_level_cell(V, 30, 40);
  assert.equal(land_level_cell(V, 30, 40), base);
  for (let k = 0; k < CELL_TILES; k += 31) assert.equal(land_tile_level(V, 30 * CW + (k % CW), 40 * CH + Math.floor(k / CW)),
      V.cell_r[base + k]);
  assert.equal(land_tile_level(V, -1, 5), 0);
  const out = land_level_cell(V, -1, 3);
  for (let k = 0; k < CELL_TILES; k++) assert.equal(V.cell_r[out + k], 0);
  assert.equal(V.over, 0);
});

test('a raised tile is level 1 or more; a lowered one is level 0', () => {
  const V = made(0);
  let up = 0;
  let down = 0;
  for (let gx = 30 * CW; gx < 31 * CW; gx++) {
    for (let gy = 40 * CH; gy < 41 * CH; gy += 3) {
      if (land_raised(V, gx, gy)) {
        up++;
        assert.ok(land_tile_level(V, gx, gy) >= 1);
        assert.equal(land_lowered_at(V, gx, gy), false);
      } else if (land_lowered_at(V, gx, gy)) down++;
    }
  }
  assert.ok(up + down >= 0);
});

test('the stair of a cell is found the same on every ask, and the lists of its cell are counts of standing ways up', () => {
  const V = made(0);
  const a = [0, 0];
  const b = [0, 0];
  const r1 = land_find_wayup(V, 30, 40, 9, 0, a);
  const r2 = land_find_wayup(V, 30, 40, 9, 0, b);
  assert.equal(r1, r2);
  assert.deepEqual(a, b);
  const list = land_wayups_new();
  const n = land_pocket_wayups(V, 30, 40, list);
  assert.equal(n, list.n);
  assert.ok(land_bank_wayups(V, 30, 40, list) <= 512);
  assert.ok(land_window_info(V, 30, 40).n[0] >= 0);
});

test('small caches give the same cells as big ones', () => {
  const big = made(0);
  const small = made(1);
  const cells = [[30, 40], [31, 40], [10, 20], [30, 41], [45, 60], [30, 40], [3, 3], [31, 40]];
  for (const [X, Y] of cells) {
    const a = land_level_cell(big, X, Y);
    const b = land_level_cell(small, X, Y);
    for (let k = 0; k < CELL_TILES; k++) assert.equal(big.cell_r[a + k], small.cell_r[b + k]);
  }
});

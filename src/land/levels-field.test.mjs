import test from 'node:test';
import assert from 'node:assert/strict';
import { land_levels_new, land_levels_set, land_levels_wet, land_q_cell, land_q_tile, land_q_at_least, land_wet_cell, land_wet_tile, STAIRS_MAX } from './levels-field.mjs';
import { NR } from './realm-k.mjs';
import { CW, CH, CELL_TILES, LAND_WATER } from './levels-k.mjs';

const RULE = { detail: 5200, warpReach: 12, wobbleReach: 20, wobbleSpacing: 3, wobbleOctaves: 2, wobbleStretch: 1, window: 2, faceRows: 3, minFeature: [4, 4], levels: [0] };

function made(slots, land_code) {
  const L = land_levels_new(slots);
  const e0 = new Float64Array(NR).fill(0.55);
  land_levels_set(L, 5, e0, [{ X: 3, Y: 4, port: 9 }], 1, RULE);
  land_levels_wet(L, new Uint8Array(NR).fill(land_code), new Uint8Array(NR), new Float64Array(NR).fill(0.5));
  return L;
}

test('the raise line is rounded once to Q16 and the stairs are copied', () => {
  const L = made(4, 0);
  assert.equal(L.e0q[0], Math.floor(0.55 * 65536 + 0.5));
  assert.deepEqual([L.stairs_n, L.stair_x[0], L.stair_y[0], L.stair_port[0]], [1, 3, 4, 9]);
  assert.ok(STAIRS_MAX >= 1000);
});

test('q of a cell is the tile q of each of its tiles', () => {
  const L = made(4, 0);
  const base = land_q_cell(L, 40, 50);
  for (let k = 0; k < CELL_TILES; k += 37) assert.equal(L.q[base + k], land_q_tile(L, 40 * CW + (k % CW), 50 * CH + Math.floor(k / CW)));
});

test('q at least th answers the same as q >= th', () => {
  const L = made(4, 0);
  for (let k = 0; k < 200; k++) {
    const gx = 700 + k * 3;
    const gy = 1200 + k * 5;
    const q = land_q_tile(L, gx, gy);
    for (const th of [q - 9000, q - 1, q, q + 1, q + 9000]) assert.equal(land_q_at_least(L, gx, gy, th), q >= th);
  }
});

test('a cache of 4 slots and a cache of 400 give the same cells in any order', () => {
  const small = made(4, 0);
  const big = made(400, 0);
  const cells = [[10, 10], [11, 10], [12, 10], [13, 10], [14, 10], [10, 10], [11, 10], [40, 60], [10, 10]];
  for (const [X, Y] of cells) {
    const a = land_q_cell(small, X, Y);
    const b = land_q_cell(big, X, Y);
    assert.deepEqual(small.q.slice(a, a + CELL_TILES), big.q.slice(b, b + CELL_TILES));
    const c = land_wet_cell(small, X, Y);
    const d = land_wet_cell(big, X, Y);
    assert.deepEqual(small.wet.slice(c, c + CELL_TILES), big.wet.slice(d, d + CELL_TILES));
  }
});

test('water cells are wet inland and dry meadow is not; the tile flag is the cell flag', () => {
  const wet = made(4, LAND_WATER);
  const dry = made(4, 0);
  const a = land_wet_cell(wet, 40, 50);
  const b = land_wet_cell(dry, 40, 50);
  let n = 0;
  for (let k = 0; k < CELL_TILES; k++) {
    assert.equal(wet.wet[a + k], land_wet_tile(wet, 40 * CW + (k % CW), 50 * CH + Math.floor(k / CW)));
    n += wet.wet[a + k];
    assert.equal(dry.wet[b + k], 0);
  }
  assert.equal(n, CELL_TILES);
});

test('the wet flags stay dry within the reach of the border line', () => {
  const wet = made(4, LAND_WATER);
  const a = land_wet_cell(wet, 1, 50);
  assert.equal(wet.wet[a], 0);
});

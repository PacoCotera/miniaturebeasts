import test from 'node:test';
import assert from 'node:assert/strict';
import { land_draw_stream, land_lay_bridge, WANDER, WANDER_SLOPE } from './streams-draw.mjs';
import { TV_GRASS, TV_WATER, TV_BRIDGE, TV_CLIFF, TV_DEEP } from './terrain-k.mjs';
import { PORT_NONE } from './ctx-k.mjs';
import { RW } from './realm-k.mjs';
import { CW, CH } from './levels-k.mjs';
import { fixture } from './ctx-fixture.test.mjs';

// A window of 3 x 3 cells of grass, its corner at the world tile (gx0, gy0).
function grass_window(gx0, gy0) {
  const W = 3 * CW;
  const H = 3 * CH;
  return { t: new Uint8Array(W * H).fill(TV_GRASS), raised: new Uint8Array(W * H), mask: new Uint8Array(W * H), W, H, gx0, gy0 };
}

// The first piece with a port in and a port out, no falls and no mouth.
function through_piece(C) {
  for (let p = 0; p < C.sp_n; p++) if (C.sp_in_side[p] !== PORT_NONE && C.sp_out_side[p] !== PORT_NONE && !C.sp_mouth[p]) return p;
  return -1;
}

test('a stream through a cell is painted as water on the window and marked in the mask', () => {
  const C = fixture();
  const p = through_piece(C);
  assert.ok(p >= 0);
  const win = grass_window(0, 0);
  const n = land_draw_stream(C, win, CW, CH, p, 0, 0, 0, 0);
  assert.ok(n > 10);
  let water = 0;
  for (let k = 0; k < win.t.length; k++) {
    if (win.t[k] === TV_WATER) water++;
    assert.equal(win.mask[k] === 1, win.t[k] === TV_WATER);
  }
  assert.ok(water >= n);
  assert.equal(C.dr_slope, 0);
  assert.equal(C.dr_rin, 0);
  assert.equal(C.rt.heap.refused, 0);
});

test('raised land is never drawn over, and a slope makes the stream run straighter', () => {
  const C = fixture();
  const p = through_piece(C);
  const win = grass_window(0, 0);
  const x = CW + C.sp_bend_x[p];
  const y = CH + C.sp_bend_y[p];
  for (let dy = -3; dy <= 3; dy++) for (let dx = 6; dx <= 8; dx++) win.raised[(y + dy) * win.W + x + dx] = 1;
  const before = win.raised.slice();
  land_draw_stream(C, win, CW, CH, p, 0, 0, 0, 0);
  assert.equal(C.dr_slope, 1);
  assert.deepEqual(win.raised, before);
  for (let k = 0; k < win.t.length; k++) if (win.raised[k]) assert.notEqual(win.t[k], TV_WATER);
  assert.ok(WANDER_SLOPE < WANDER);
});

test('a piece with a single way point draws nothing: a source with no port out has one point too few', () => {
  const C = fixture();
  let p = -1;
  for (let i = 0; i < C.sp_n && p < 0; i++) if (C.sp_in_side[i] === PORT_NONE && C.sp_out_side[i] === PORT_NONE) p = i;
  if (p < 0) return;
  assert.equal(land_draw_stream(C, grass_window(0, 0), CW, CH, p, 0, 0, 0, 0), 0);
});

test('cliff and deep water stop the brush and are kept', () => {
  const C = fixture();
  const p = through_piece(C);
  const win = grass_window(0, 0);
  for (let x = 0; x < win.W; x++) {
    win.t[(CH + C.sp_bend_y[p]) * win.W + x] = x % 2 ? TV_CLIFF : TV_DEEP;
  }
  land_draw_stream(C, win, CW, CH, p, 0, 0, 0, 0);
  for (let x = 0; x < win.W; x++) assert.ok([TV_CLIFF, TV_DEEP].includes(win.t[(CH + C.sp_bend_y[p]) * win.W + x]));
});

test('a bridge turns the unbroken run of water along its bank row, 2 rows wide, into bridge', () => {
  const C = fixture();
  assert.ok(C.tr_nb > 0);
  const b = 0;
  const first = C.tr_br_cells[0];
  const horiz = C.tr_br_axis[b] === 1;
  const gx0 = (first % RW) * CW - 2 * CW;
  const gy0 = ((first / RW) | 0) * CH - 2 * CH;
  const win = { t: new Uint8Array(5 * CW * 5 * CH).fill(TV_WATER), raised: null, mask: null, W: 5 * CW, H: 5 * CH, gx0, gy0 };
  const n = land_lay_bridge(C, win, b);
  assert.ok(n > 0);
  let bridge = 0;
  for (let k = 0; k < win.t.length; k++) if (win.t[k] === TV_BRIDGE) bridge++;
  assert.equal(bridge, n);
  assert.equal(n, horiz ? 2 * win.W : 2 * win.H);
});

test('a bridge laid on dry ground lays nothing', () => {
  const C = fixture();
  const win = grass_window(0, 0);
  assert.equal(land_lay_bridge(C, win, 0), 0);
});

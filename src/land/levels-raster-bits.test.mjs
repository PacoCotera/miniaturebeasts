import test from 'node:test';
import assert from 'node:assert/strict';
import { raster_new } from './levels-raster.mjs';
import { raster_elem, raster_open_close, raster_open_close_near, bits_pack, bits_unpack, bits_repad, bits_stage } from './levels-raster-bits.mjs';

const W = 16;
const H = 16;

// A 16 x 16 raster from 16 rows of 16 characters, '1' raised.
function grid(rows) {
  const r = new Uint8Array(W * H);
  rows.forEach((s, y) => {
    for (let x = 0; x < W; x++) r[y * W + x] = s[x] === '1' ? 1 : 0;
  });
  return r;
}

function show(r) {
  const rows = [];
  for (let y = 0; y < H; y++) rows.push(Array.from(r.subarray(y * W, y * W + W)).join(''));
  return rows;
}

function empty() {
  return grid(new Array(H).fill('0'.repeat(W)));
}

function put(r, x0, y0, w, h, v) {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) r[y * W + x] = v;
}

const E = { w: 4, h: 4 };

test('the element is a rectangle', () => {
  const e = { w: 0, h: 0 };
  raster_elem(e, 5, 3);
  assert.deepEqual(e, { w: 5, h: 3 });
});

test('pack then unpack gives the raster back, whatever the pad', () => {
  const r = grid(['0000000011111111', '1010101010101010', ...new Array(14).fill('1100110011001100')]);
  for (const P of [0, 4, 7, 31]) {
    const WW = (W + 2 * P + 31) >> 5;
    const b = new Int32Array(H * WW);
    bits_pack(b, r, W, H, P, WW, 1);
    const out = new Uint8Array(W * H);
    bits_unpack(out, b, W, H, P, WW);
    assert.deepEqual(show(out), show(r));
  }
});

test('repad copies each row\'s first and last tile into the bits round it', () => {
  const r = empty();
  put(r, 0, 3, 1, 1, 1);
  put(r, 15, 5, 1, 1, 1);
  const P = 4;
  const WW = (W + 2 * P + 31) >> 5;
  const b = new Int32Array(H * WW);
  bits_pack(b, r, W, H, P, WW, 1);
  bits_repad(b, W, H, P, WW);
  assert.equal(b[3 * WW] & 0xf, 0xf);
  assert.equal(b[5 * WW] >>> (P + W) & 1, 1);
  assert.equal(b[4 * WW] & 0xf, 0);
});

test('an erosion of the element keeps only a block the element fits in', () => {
  const S = raster_new(W, H);
  const r = empty();
  put(r, 4, 4, 5, 5, 1);
  const P = E.w;
  const WW = (W + 2 * P + 31) >> 5;
  const b = new Int32Array(H * WW);
  bits_pack(b, r, W, H, P, WW, 1);
  bits_repad(b, W, H, P, WW);
  const out = new Int32Array(H * WW);
  bits_stage(S, out, b, W, H, E, P, E.h, WW, true, false);
  const back = new Uint8Array(W * H);
  bits_unpack(back, out, W, H, P, WW);
  let n = 0;
  for (let i = 0; i < W * H; i++) n += back[i];
  assert.equal(n, 4);
});

test('opening and closing: a lone raised tile goes, an 8 x 8 hill stays, a one-tile gap between two blocks is closed', () => {
  const S = raster_new(W, H);
  const r = empty();
  put(r, 1, 1, 1, 1, 1);
  put(r, 6, 6, 8, 8, 1);
  const out = new Uint8Array(W * H);
  assert.equal(raster_open_close(S, out, r, W, H, E, null), 1);
  assert.equal(out[1 * W + 1], 0);
  assert.equal(out[6 * W + 6], 1);
  assert.equal(out[13 * W + 13], 1);
  const g = empty();
  put(g, 2, 6, 6, 6, 1);
  put(g, 9, 6, 6, 6, 1);
  raster_open_close(S, out, g, W, H, E, null);
  assert.equal(out[8 * W + 8], 1);
});

test('held tiles keep their level through the opening and closing', () => {
  const S = raster_new(W, H);
  const r = empty();
  put(r, 1, 1, 1, 1, 1);
  put(r, 6, 6, 8, 8, 1);
  const lk = new Uint8Array(W * H);
  lk[1 * W + 1] = 1;
  lk[8 * W + 8] = 2;
  const out = new Uint8Array(W * H);
  raster_open_close(S, out, r, W, H, E, lk);
  assert.equal(out[1 * W + 1], 1);
  assert.equal(out[8 * W + 8], 0);
});

test('an element wider than 31 tiles is refused', () => {
  const S = raster_new(W, H);
  assert.equal(raster_open_close(S, new Uint8Array(W * H), empty(), W, H, { w: 32, h: 4 }, null), 0);
});

test('the opening and closing near a change is the one of the whole raster', () => {
  const S = raster_new(W, H);
  const prev = empty();
  put(prev, 3, 3, 9, 9, 1);
  const co = new Uint8Array(W * H);
  raster_open_close(S, co, prev, W, H, E, null);
  const r = prev.slice();
  r[7 * W + 7] = 0;
  const near = new Uint8Array(W * H);
  raster_open_close_near(S, near, r, prev, co, W, H, E, null);
  const whole = new Uint8Array(W * H);
  raster_open_close(S, whole, r, W, H, E, null);
  assert.deepEqual(show(near), show(whole));
});

test('nothing changed: the near result is the known one, also when out is co itself', () => {
  const S = raster_new(W, H);
  const r = empty();
  put(r, 3, 3, 9, 9, 1);
  const co = new Uint8Array(W * H);
  raster_open_close(S, co, r, W, H, E, null);
  const keep = co.slice();
  raster_open_close_near(S, co, r, r, co, W, H, E, null);
  assert.deepEqual(show(co), show(keep));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { raster_new } from './levels-raster.mjs';
import { raster_foot_room, raster_lean_at, raster_fix_patterns, raster_drop_small, raster_relock, raster_has_lip } from './levels-raster-pat.mjs';

const W = 16;
const H = 16;
const FACE = 3;

function empty() {
  return new Uint8Array(W * H);
}

function put(r, x0, y0, w, h, v) {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) r[y * W + x] = v;
}

function rows_of(r, y0, y1) {
  const rows = [];
  for (let y = y0; y <= y1; y++) rows.push(Array.from(r.subarray(y * W, y * W + W)).join(''));
  return rows;
}

function fix(r, from, lk) {
  const out = new Uint8Array(W * H);
  const ok = raster_fix_patterns(raster_new(W, H), out, r, W, H, FACE, from, lk);
  return { out, ok };
}

test('the foot room is the face rows, the foot row and one walkable row more', () => {
  assert.equal(raster_foot_room(3), 5);
  assert.equal(raster_foot_room(2), 4);
});

// A side wall that moves one column in going south: the wall above runs down column 8, the one below down column 9.
function lean() {
  const r = empty();
  put(r, 8, 0, 5, 6, 1);
  put(r, 9, 6, 4, 4, 1);
  return r;
}

test('a lone south lip between two walls one column apart is a lean; a plain lip is not', () => {
  const r = lean();
  assert.equal(raster_lean_at(r, W, W * H, 5 * W + 8), true);
  assert.equal(raster_lean_at(r, W, W * H, 5 * W + 10), false);
  assert.equal(raster_lean_at(r, W, W * H, 2 * W + 8), false);
});

test('a lean is kept: the passes leave its one-column jog', () => {
  const r = lean();
  const { out, ok } = fix(r, null, null);
  assert.equal(out[6 * W + 8], 0);
  assert.equal(ok, 1);
});

test('the lean test reads only inside the raster', () => {
  const r = lean();
  assert.equal(raster_lean_at(r, W, W * H, 1), false);
  assert.equal(raster_lean_at(r, W, W * 7, 5 * W + 8), false);
});

test('P4: a diagonal pinch is closed: the two low tiles of the 2 x 2 are raised', () => {
  const r = empty();
  put(r, 6, 6, 1, 1, 1);
  put(r, 7, 7, 1, 1, 1);
  const { out } = fix(r, null, null);
  assert.deepEqual(rows_of(out, 5, 8), ['0000000000000000', '0000001100000000', '0000001100000000', '0000000000000000']);
  const s = empty();
  put(s, 7, 6, 1, 1, 1);
  put(s, 6, 7, 1, 1, 1);
  assert.deepEqual(rows_of(fix(s, null, null).out, 6, 7), ['0000001100000000', '0000001100000000']);
});

test('P6: a short foot is filled: raised tiles a row and a half under a lip fill the gap up to them', () => {
  const r = empty();
  put(r, 3, 0, 10, 6, 1);
  put(r, 3, 7, 10, 3, 1);
  const { out } = fix(r, null, null);
  for (let x = 3; x < 13; x++) assert.equal(out[6 * W + x], 1);
});

test('P5: a lone south lip with nothing beside it gets the tile below it raised', () => {
  const r = empty();
  put(r, 6, 0, 1, 5, 1);
  const { out } = fix(r, null, null);
  assert.equal(out[5 * W + 6], 1);
});

test('a fix from a known fixed point is that raster; a held tile marks its neighbourhood again', () => {
  const r = empty();
  put(r, 3, 0, 10, 6, 1);
  put(r, 3, 7, 10, 3, 1);
  const first = fix(r, null, null);
  assert.equal(first.ok, 1);
  const again = fix(first.out, first.out, null);
  assert.deepEqual(rows_of(again.out, 0, 15), rows_of(first.out, 0, 15));
  assert.equal(again.ok, 1);
  const lowered = first.out.slice();
  lowered[6 * W + 5] = 0;
  const lk = empty();
  lk[6 * W + 5] = 2;
  assert.equal(fix(lowered, first.out, lk).out[6 * W + 5], 1);
});

test('a lone column is carried down to the bottom of the raster in one round', () => {
  const r = empty();
  put(r, 6, 0, 1, 2, 1);
  const { out, ok } = fix(r, null, null);
  assert.equal(ok, 1);
  assert.equal(out[13 * W + 6], 1);
});

test('P3: a hill or hollow under 100 tiles that does not reach the rim takes the level of what rings it; one on the rim stays', () => {
  const S = raster_new(W, H);
  const hill = empty();
  put(hill, 5, 5, 3, 3, 1);
  put(hill, 0, 0, 3, 3, 1);
  raster_drop_small(S, hill, W, H);
  assert.equal(hill[6 * W + 6], 0);
  assert.equal(hill[1 * W + 1], 1);
  const hollow = empty();
  put(hollow, 0, 0, W, H, 1);
  put(hollow, 5, 5, 3, 3, 0);
  raster_drop_small(S, hollow, W, H);
  assert.equal(hollow[6 * W + 6], 1);
  const big = empty();
  put(big, 2, 2, 11, 11, 1);
  raster_drop_small(S, big, W, H);
  assert.equal(big[6 * W + 6], 1);
});

test('relock sets the held tiles: 1 raised, 2 low; has_lip reads the rim as itself', () => {
  const r = empty();
  const lk = empty();
  lk[3] = 1;
  lk[4] = 2;
  r[4] = 1;
  raster_relock(r, lk, W * H);
  assert.deepEqual([r[3], r[4]], [1, 0]);
  const q = empty();
  put(q, 0, 0, W, 4, 1);
  assert.equal(raster_has_lip(q, W, H, 5, 3), true);
  assert.equal(raster_has_lip(q, W, H, 5, 2), false);
  assert.equal(raster_has_lip(q, W, H, -3, 3), true);
  const full = empty();
  put(full, 0, 0, W, H, 1);
  assert.equal(raster_has_lip(full, W, H, 5, 15), false);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { raster_new } from './levels-raster.mjs';
import { raster_blocked_at, raster_blocked_edge, raster_gaps_box, raster_fix_gaps } from './levels-raster-gaps.mjs';

const W = 16;
const H = 16;
const RULE = { window: 1, faceRows: 3 };

function empty() {
  return new Uint8Array(W * H);
}

function put(r, x0, y0, w, h, v) {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) r[y * W + x] = v;
}

// Raised land on both sides of a low corridor three tiles wide (x 7 .. 9): its middle tile walks between two tiles that block.
function corridor() {
  const r = empty();
  put(r, 0, 4, 7, 8, 1);
  put(r, 10, 4, 6, 8, 1);
  return r;
}

test('a raised tile blocks unless all four neighbours are raised; a low tile beside raised land blocks', () => {
  const r = corridor();
  assert.equal(raster_blocked_at(r, W, H, 3, 8), false);
  assert.equal(raster_blocked_at(r, W, H, 6, 8), true);
  assert.equal(raster_blocked_at(r, W, H, 7, 8), true);
  assert.equal(raster_blocked_at(r, W, H, 8, 8), false);
});

test('the 3 rows under a south lip are rock, the foot row is not', () => {
  const r = empty();
  put(r, 3, 0, 10, 6, 1);
  for (let y = 6; y <= 8; y++) assert.equal(raster_blocked_at(r, W, H, 7, y), true);
  assert.equal(raster_blocked_at(r, W, H, 7, 10), false);
  assert.equal(raster_blocked_edge(r, W, H, 7, 10), false);
});

test('at the raster\'s edge what lies outside counts as low', () => {
  const r = empty();
  put(r, 0, 0, W, H, 1);
  assert.equal(raster_blocked_at(r, W, H, 0, 8), true);
  assert.equal(raster_blocked_at(r, W, H, 8, 8), false);
  assert.equal(raster_blocked_edge(r, W, H, 8, 8), false);
});

test('a gap is a walking tile with a blocking tile on both sides', () => {
  const S = raster_new(W, H);
  assert.ok(raster_gaps_box(S, corridor(), W, H, 5, 5, 10, 10) > 0);
  const open = empty();
  put(open, 0, 0, 4, H, 1);
  assert.equal(raster_gaps_box(S, open, W, H, 5, 5, 10, 10), 0);
  assert.equal(raster_gaps_box(S, open, W, H, 10, 10, 5, 5), 0);
});

test('fixing the gaps closes them with edits that leave fewer gaps', () => {
  const S = raster_new(W, H);
  const r = corridor();
  const before = raster_gaps_box(S, r, W, H, 5, 5, 10, 10);
  const n = raster_fix_gaps(S, r, W, H, RULE, null, empty());
  assert.ok(n > 0);
  assert.ok(raster_gaps_box(S, r, W, H, 5, 5, 10, 10) < before);
});

test('held tiles and tiles the rule keeps low are not edited', () => {
  const S = raster_new(W, H);
  const r = corridor();
  const lk = new Uint8Array(W * H).fill(2);
  const copy = r.slice();
  assert.equal(raster_fix_gaps(S, r, W, H, RULE, lk, empty()), 0);
  assert.deepEqual(r, copy);
  const keep = new Uint8Array(W * H);
  put(keep, 7, 0, 3, H, 1);
  raster_fix_gaps(S, r, W, H, RULE, null, keep);
  for (let y = 0; y < H; y++) for (let x = 7; x < 10; x++) assert.equal(r[y * W + x], copy[y * W + x]);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { raster_new } from './levels-raster.mjs';
import { raster_walk_parts, raster_components, raster_comps_new, raster_blob_of } from './levels-raster-walk.mjs';

const W = 16;
const H = 16;

function empty() {
  return new Uint8Array(W * H);
}

function put(r, x0, y0, w, h, v) {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) r[y * W + x] = v;
}

// A raised wall down column 8 with one low tile at row 8 (the end piece's rows beside it do not walk), and the tile and the two beside it as a way up or not.
function walls(way_at_gap) {
  const R = empty();
  put(R, 8, 0, 1, H, 1);
  R[8 * W + 8] = 0;
  const way = empty();
  if (way_at_gap) put(way, 7, 8, 3, 1, 1);
  return { R, way };
}

function parts(R, way, wblock) {
  const wk = empty();
  raster_walk_parts(wk, R, W, H, way, wblock || empty());
  return wk;
}

test('a low tile beside a raised one does not walk, one in the open does; a raised tile walks when all four neighbours are raised', () => {
  const R = empty();
  put(R, 4, 4, 5, 5, 1);
  const wk = parts(R, empty());
  assert.equal(wk[6 * W + 6], 1);
  assert.equal(wk[6 * W + 3], 0);
  assert.equal(wk[6 * W + 4], 0);
  assert.equal(wk[12 * W + 12], 1);
});

test('the three rows under a south lip are rock; a way up\'s tile walks, and water that blocks does not', () => {
  const R = empty();
  put(R, 4, 4, 5, 3, 1);
  const wk = parts(R, empty());
  for (let y = 7; y <= 9; y++) assert.equal(wk[y * W + 6], 0);
  assert.equal(wk[10 * W + 6], 1);
  const way = empty();
  way[8 * W + 6] = 1;
  assert.equal(parts(R, way)[8 * W + 6], 1);
  const wblock = empty();
  wblock[12 * W + 12] = 1;
  assert.equal(parts(R, empty(), wblock)[12 * W + 12], 0);
});

test('the cell beyond a south run\'s end is the end piece\'s: rows L - 2 .. L + 3 beside the lip do not walk', () => {
  const R = empty();
  put(R, 4, 2, 5, 5, 1);
  const wk = parts(R, empty());
  for (let y = 4; y <= 9; y++) assert.equal(wk[y * W + 9], 0);
});

test('two parts are two components, and one tile of way up joins them', () => {
  const edge = empty();
  const C = raster_comps_new(W * H);
  const apart = walls(false);
  raster_components(C, parts(apart.R, apart.way), W, H, edge, apart.way);
  assert.equal(C.count, 2);
  assert.ok(C.n[0] > 0 && C.n[1] > 0);
  const joined = walls(true);
  raster_components(C, parts(joined.R, joined.way), W, H, edge, joined.way);
  assert.equal(C.count, 1);
  assert.equal(C.way[0], 1);
});

test('a component keeps the order its tiles were met in, and says whether it touches the edge', () => {
  const wk = empty();
  put(wk, 5, 5, 2, 2, 1);
  const edge = empty();
  edge[6 * W + 6] = 1;
  const C = raster_comps_new(W * H);
  raster_components(C, wk, W, H, edge, empty());
  assert.equal(C.count, 1);
  assert.deepEqual(Array.from(C.tiles.subarray(0, 4)), [5 * W + 5, 5 * W + 6, 6 * W + 5, 6 * W + 6]);
  assert.equal(C.open[0], 1);
  assert.equal(C.lab[5 * W + 5], 0);
  assert.equal(C.lab[0], -1);
});

test('a blob: the tiles of its level joined to the tiles given; not when it reaches the rim, a blocked tile, the box or the limit', () => {
  const S = raster_new(W, H);
  const r = empty();
  put(r, 6, 6, 4, 4, 1);
  const tiles = Int32Array.from([6 * W + 6]);
  assert.equal(raster_blob_of(S, r, W, H, tiles, 1, 1, 100, null, null), 16);
  assert.equal(S.q[0], 6 * W + 6);
  assert.equal(raster_blob_of(S, r, W, H, tiles, 1, 1, 10, null, null), -1);
  const bad = empty();
  bad[7 * W + 7] = 1;
  assert.equal(raster_blob_of(S, r, W, H, tiles, 1, 1, 100, bad, null), -1);
  assert.equal(raster_blob_of(S, r, W, H, tiles, 1, 1, 100, null, [6, 6, 8, 8]), -1);
  assert.equal(raster_blob_of(S, r, W, H, tiles, 1, 1, 100, null, [5, 5, 10, 10]), 16);
  const rim = empty();
  put(rim, 1, 6, 4, 4, 1);
  assert.equal(raster_blob_of(S, rim, W, H, Int32Array.from([6 * W + 2]), 1, 1, 100, null, null), -1);
  assert.equal(raster_blob_of(S, r, W, H, Int32Array.from([0]), 1, 1, 100, null, null), 0);
});

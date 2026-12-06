// Unit tests of the parts of walkable ground (gaps-parts.mjs) on windows made by hand. Run: node --test src/land/gaps-parts.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  land_parts_make, land_parts_order, parts_anchor, parts_pocket, parts_target,
} from './gaps-parts.mjs';
import { TV_GRASS, TV_THICKET, TV_CLIFF, TV_WATER } from './terrain-k.mjs';
import { GAP_WAYUP_CAP } from './gates-k.mjs';
import { GW, GGX0, GGY0, NO_WAYUPS, gap_kit, pocket_window } from './gates-fixture.test.mjs';

function parts(t, wayups = NO_WAYUPS) {
  const { K } = gap_kit();
  K.t = t;
  land_parts_make(K, wayups);
  land_parts_order(K);
  return K;
}

// A window of grass with a cliff block of 10 x 6 tiles at (30, 30).
function cliff_window() {
  const t = new Uint8Array(GW * GW).fill(TV_GRASS);
  for (let y = 30; y < 36; y++) for (let x = 30; x < 40; x++) t[y * GW + x] = TV_CLIFF;
  return t;
}

function way_at(x, y, w, h) {
  return { n: 1, x: Int32Array.of(GGX0 + x), y: Int32Array.of(GGY0 + y), w: Int32Array.of(w), h: Int32Array.of(h) };
}

test('the walking tiles: water, deep water and thicket block', () => {
  const t = new Uint8Array(GW * GW).fill(TV_GRASS);
  t[5 * GW + 5] = TV_WATER;
  t[5 * GW + 6] = TV_THICKET;
  const K = parts(t);
  assert.equal(K.pass[5 * GW + 5], 0);
  assert.equal(K.pass[5 * GW + 6], 0);
  assert.equal(K.pass[5 * GW + 7], 1);
});

test('a cliff: its top walks, its lip (ring) and the face under it do not, the foot row does', () => {
  const K = parts(cliff_window());
  assert.equal(K.pass[32 * GW + 34], 1, 'top');
  assert.equal(K.pass[30 * GW + 34], 0, 'ring on the north side');
  assert.equal(K.pass[35 * GW + 34], 0, 'ring on the south side');
  assert.equal(K.pass[36 * GW + 34], 0, 'face');
  assert.equal(K.pass[38 * GW + 34], 0, 'the last row of face');
  assert.equal(K.pass[39 * GW + 34], 1, 'foot');
});

test('a way up walks across the lip and the face; the part of the window it is clipped to is read', () => {
  const t = cliff_window();
  const K = parts(t, way_at(35, 35, 2, 5));
  assert.equal(K.pass[35 * GW + 35], 1);
  assert.equal(K.pass[37 * GW + 36], 1);
  assert.equal(K.pass[37 * GW + 37], 0);
  const out = parts(t, way_at(-5, 10, 8, 1));
  assert.equal(out.relief.wus[0].x, 0);
  assert.equal(out.relief.wus[0].w, 3);
  const none = parts(t, way_at(-9, 10, 8, 1));
  assert.equal(none.relief.wus[0].w, 0, 'a way up wholly outside the window is empty');
});

test('way ups beyond the record are counted, not read', () => {
  const n = GAP_WAYUP_CAP + 3;
  const rec = { n, x: new Int32Array(n), y: new Int32Array(n), w: new Int32Array(n).fill(1), h: new Int32Array(n).fill(1) };
  const K = parts(cliff_window(), rec);
  assert.equal(K.nwu_over, 3);
});

test('the parts are labelled in scan order, with their tiles, box and rim flag', () => {
  const K = parts(pocket_window(3));
  assert.equal(K.ncomps, 2);
  assert.equal(K.c_n[0], GW * GW - 12 * 12, 'the land round the ring is first in the scan');
  assert.equal(K.c_edge[0], 1);
  assert.equal(K.c_n[1], 6 * 6);
  assert.equal(K.c_x0[1], 20);
  assert.equal(K.c_x1[1], 25);
  assert.equal(K.c_y0[1], 20);
  assert.equal(K.c_y1[1], 25);
  assert.equal(K.c_edge[1], 0);
  assert.equal(K.c_n[0] + K.c_n[1], K.pass.reduce((a, b) => a + b, 0));
  assert.equal(K.lab[22 * GW + 22], 1);
  assert.equal(K.lab[2 * GW + 2], 0);
  assert.equal(K.lab[19 * GW + 19], -1);
  assert.equal(K.c_tiles[K.c_start[1]], 20 * GW + 20, 'a part\'s tiles start at its first tile');
});

test('the parts are ordered smallest first; the upper then the left one on a tie', () => {
  const t = new Uint8Array(GW * GW).fill(TV_THICKET);
  for (const [x, y] of [[10, 10], [30, 5], [5, 30], [40, 40]]) t[y * GW + x] = TV_GRASS;
  t[40 * GW + 41] = TV_GRASS;
  const K = parts(t);
  const order = Array.from(K.c_order.subarray(0, K.ncomps), (c) => [K.c_x0[c], K.c_y0[c]]);
  assert.deepEqual(order, [[30, 5], [10, 10], [5, 30], [40, 40]]);
});

test('a pocket: small, off the rim and wholly within the cells it touches; a part on the rim is an anchor', () => {
  const K = parts(pocket_window(3));
  assert.equal(parts_pocket(K, 1), true);
  assert.equal(parts_anchor(K, 1), false);
  assert.equal(parts_pocket(K, 0), false);
  assert.equal(parts_anchor(K, 0), true);
});

test('a target for the pocket is a walking tile of another part that is an anchor, larger, or equal and later', () => {
  const K = parts(pocket_window(3));
  assert.equal(parts_target(K, 2 * GW + 2, 1), true);
  assert.equal(parts_target(K, 22 * GW + 22, 1), false, 'its own part');
  assert.equal(parts_target(K, 19 * GW + 19, 1), false, 'thicket');
  assert.equal(parts_target(K, 22 * GW + 22, 0), false, 'the pocket is neither an anchor nor larger than the large part');
});

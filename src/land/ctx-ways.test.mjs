import test from 'node:test';
import assert from 'node:assert/strict';
import { land_stair_wayup, land_coast_edges } from './ctx-ways.mjs';
import { STAIR_SOUTH, STAIR_NORTH, STAIR_EW } from './ctx-k.mjs';
import { SHORE_SHALLOW } from './shore.mjs';
import { CW, CH, WTW, WTH } from './levels-k.mjs';
import { fixture } from './ctx-fixture.test.mjs';

test('every stair stands on an edge: B is south of A or east of it, and the kind follows the levels', () => {
  const C = fixture();
  assert.ok(C.st_n > 50);
  for (let i = 0; i < C.st_n; i++) {
    if (C.st_south[i]) assert.deepEqual([C.st_bx[i], C.st_by[i]], [C.st_ax[i], C.st_ay[i] + 1]);
    else assert.deepEqual([C.st_bx[i], C.st_by[i]], [C.st_ax[i] + 1, C.st_ay[i]]);
    const kind = C.st_south[i] ? (C.st_upper_a[i] ? STAIR_SOUTH : STAIR_NORTH) : STAIR_EW;
    assert.equal(C.st_kind[i], kind);
    assert.ok(C.st_port[i] >= 6);
  }
});

test('only a south stair has a way up, 2 tiles wide on the face of its cell', () => {
  const C = fixture();
  const out = new Int32Array(2);
  let found = 0;
  for (let i = 0; i < C.st_n; i++) {
    const got = land_stair_wayup(C, i, out);
    if (C.st_kind[i] !== STAIR_SOUTH) assert.equal(got, 0);
    if (got) {
      found++;
      assert.ok(Math.abs(out[0] - (C.st_ax[i] * CW + C.st_port[i])) < 3 * CW, `x ${out[0]} port ${C.st_port[i]}`);
      assert.ok(Math.abs(out[1] - (C.st_ay[i] + 1) * CH) < 2 * CH, `y ${out[1]}`);
    }
  }
  assert.ok(found > 0);
});

test('the coast edges: deep water 1 or 2 tiles, the waterline, then 2 or 3 tiles of beach', () => {
  const C = fixture();
  const out = new Int32Array(3);
  for (let t = 0; t < 400; t += 3) {
    land_coast_edges(C, 30, t, out);
    assert.ok(out[0] === 1 || out[0] === 2);
    assert.equal(out[1], SHORE_SHALLOW);
    assert.ok(out[2] === SHORE_SHALLOW + 2 || out[2] === SHORE_SHALLOW + 3);
  }
});

test('a block of 3 rows shares one answer, and a cache hit equals the answer made again', () => {
  const C = fixture();
  const a = new Int32Array(3);
  const b = new Int32Array(3);
  land_coast_edges(C, 30, 90, a);
  land_coast_edges(C, 30, 91, b);
  assert.deepEqual(Array.from(a), Array.from(b));
  C.ce_have.fill(0);
  land_coast_edges(C, 30, 92, b);
  assert.deepEqual(Array.from(a), Array.from(b));
  land_coast_edges(C, WTW - 31, WTH - 40, a);
  land_coast_edges(C, WTW - 31, WTH - 40, b);
  assert.deepEqual(Array.from(a), Array.from(b));
});

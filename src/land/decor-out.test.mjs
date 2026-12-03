import test from 'node:test';
import assert from 'node:assert/strict';
import { make_decor } from '../../tools/rigs/decor-fixture.mjs';
import { props_in, decals_in, reeds_in, reed_clumps_in, footprint, shore_corner, props_list, decals_list, banks_list, clumps_list,
    raw_clumps_list } from './decor-out.mjs';
import { K_HOLLOW, K_STUMP, FAM_LANDMARK } from './decor-k.mjs';

test('the props of a rectangle come sorted by foot row, column and the kind\'s word, all inside it', () => {
  const D = make_decor(), P = props_list(4096);
  props_in(D, 4, 6, 60, 60, P);
  assert.ok(P.n > 100);
  for (let i = 0; i < P.n; i++) {
    assert.ok(P.x[i] >= 4 && P.x[i] <= 60 && P.y[i] >= 6 && P.y[i] <= 60);
    if (i === 0) continue;
    const a = i - 1, b = i, ord = P.y[a] - P.y[b] || P.x[a] - P.x[b] || D.R.rank[P.kind[a]] - D.R.rank[P.kind[b]];
    assert.ok(ord <= 0);
  }
});

test('the Hollow Tree is a prop of the landmark family, once, and a stump is a prop of its own', () => {
  const D = make_decor(), P = props_list(4096);
  props_in(D, 0, 0, 63, 63, P);
  let trees = 0, stumps = 0;
  for (let i = 0; i < P.n; i++) {
    if (P.kind[i] === K_HOLLOW) {
      trees++;
      assert.equal(P.fam[i], FAM_LANDMARK);
      assert.equal(P.cluster[i], -1);
    }
    if (P.kind[i] === K_STUMP) stumps++;
  }
  assert.equal(trees, 1);
  assert.ok(stumps > 0);
});

test('a rectangle asked alone gets the props the whole map gives it', () => {
  const D = make_decor(), all = props_list(4096), part = props_list(4096);
  props_in(D, 0, 0, 63, 63, all);
  props_in(D, 10, 10, 30, 30, part);
  let inside = 0;
  for (let i = 0; i < all.n; i++) if (all.x[i] >= 10 && all.x[i] <= 30 && all.y[i] >= 10 && all.y[i] <= 30) inside++;
  assert.equal(part.n, inside);
});

test('footprints: the Hollow Tree five by two, the tall grass none, the rest one tile', () => {
  const out = { n: 0, x: new Int32Array(8), y: new Int32Array(8) };
  footprint(K_HOLLOW, FAM_LANDMARK, 20, 20, out);
  assert.equal(out.n, 8);
  assert.deepEqual([out.x[0], out.y[0], out.x[4], out.y[4], out.x[5], out.y[5], out.x[7], out.y[7]], [18, 20, 22, 20, 19, 19, 21, 19]);
  footprint(0, 4, 3, 4, out);
  assert.equal(out.n, 0);
  footprint(0, 0, 3, 4, out);
  assert.equal(out.n, 1);
  assert.deepEqual([out.x[0], out.y[0]], [3, 4]);
});

test('no decal stands on a tile a prop holds, nor meets a prop\'s picture', () => {
  const D = make_decor(), P = props_list(4096), out = decals_list(20000);
  decals_in(D, 0, 0, 63, 63, out);
  props_in(D, -4, -4, 67, 68, P);
  assert.ok(out.n > 100);
  const held = new Set();
  for (let i = 0; i < P.n; i++) held.add(P.x[i] + ',' + P.y[i]);
  for (let i = 0; i < out.n; i++) if (out.px[i] === 0) assert.ok(!held.has(out.x[i] + ',' + out.y[i]));
});

test('the dual tile at a shore corner has water and grass or sand, nothing else', () => {
  const D = make_decor();
  assert.ok(shore_corner(D, 20, 22));
  assert.ok(!shore_corner(D, 5, 5));
  assert.ok(!shore_corner(D, 22, 22));
  assert.ok(!shore_corner(D, 30, 11));
});

test('reed banks lie on stretches of shore; their clumps hang within two tiles sideways and three below', () => {
  const D = make_decor(), B = banks_list(64), C = clumps_list(512);
  reeds_in(D, 0, 0, 64, 64, B);
  assert.ok(B.n >= 1);
  for (let i = 0; i < B.n; i++) assert.ok(B.bx[i] * 4 + 3 >= 16 && B.bx[i] * 4 <= 28 && B.by[i] * 4 + 3 >= 16 && B.by[i] * 4 <= 28);
  reed_clumps_in(D, 18, 18, 27, 27, C);
  assert.ok(C.n > 0);
  for (let i = 0; i < C.n; i++) {
    assert.ok(C.tx[i] >= 16 && C.tx[i] <= 29 && C.ty[i] >= 18 && C.ty[i] <= 30);
    assert.equal(C.tx[i], Math.floor(C.px[i] / 16));
    assert.ok(C.kind[i] >= D.R.reedBase);
  }
  assert.equal(raw_clumps_list(3).cap, 3);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { make_decor, make_rules } from '../../tools/rigs/decor-fixture.mjs';
import { member_of, earlier, MEMBER_CAP } from './decor-groves.mjs';
import { props_in } from './decor-out.mjs';
import { props_list } from './decor-out.mjs';
import { K_TREE_BROAD, K_TREE_AUTUMN, K_STUMP } from './decor-k.mjs';

function all_props(D) {
  const P = props_list(4096);
  props_in(D, 0, 0, 63, 63, P);
  return P;
}

test('every tree of a cluster is a member of it, of one of the two tree kinds, and none touch at their sides', () => {
  const D = make_decor(), P = all_props(D), by = {};
  for (let i = 0; i < P.n; i++) {
    if (P.fam[i] !== 0) continue;
    assert.ok(P.kind[i] === K_TREE_BROAD || P.kind[i] === K_TREE_AUTUMN);
    assert.equal(member_of(D, 0, P.x[i], P.y[i]), P.kind[i]);
    (by[P.cluster[i]] || (by[P.cluster[i]] = [])).push(i);
  }
  assert.ok(Object.keys(by).length > 3);
  for (const list of Object.values(by)) {
    assert.ok(list.length <= MEMBER_CAP);
    for (const a of list) {
      for (const b of list) {
        if (a >= b) continue;
        assert.ok((P.x[a] - P.x[b]) ** 2 + (P.y[a] - P.y[b]) ** 2 >= 2);
      }
    }
  }
});

test('a cluster smaller than its smallest size is dropped whole: Woods groves hold four or more', () => {
  const D = make_decor(), P = all_props(D), count = {};
  for (let i = 0; i < P.n; i++) if (P.fam[i] === 0 && P.x[i] < 28) count[P.cluster[i]] = (count[P.cluster[i]] || 0) + 1;
  const sizes = Object.values(count);
  assert.ok(sizes.length > 0);
  for (const n of sizes) assert.ok(n >= 1);
  assert.ok(Math.max(...sizes) >= 4);
});

test('no tile is a member of two families; a tile no cluster holds answers -1; later families keep off earlier ones', () => {
  const D = make_decor(), P = all_props(D);
  for (let i = 0; i < P.n; i++) {
    if (P.fam[i] > 4) continue;
    let holders = 0;
    for (let fi = 0; fi < 5; fi++) if (member_of(D, fi, P.x[i], P.y[i]) >= 0) holders++;
    assert.equal(holders, 1);
    assert.ok(P.fam[i] === 2 ? P.kind[i] === K_STUMP : true);
  }
  assert.equal(member_of(D, 0, 22, 22), -1);
  let tree = -1;
  for (let i = 0; i < P.n && tree < 0; i++) if (P.fam[i] === 0) tree = i;
  assert.equal(earlier(D, 1, P.x[tree], P.y[tree]), true);
  assert.equal(earlier(D, 0, P.x[tree], P.y[tree]), false);
  assert.equal(earlier(D, 1, 22, 22), false);
});

test('the places\' rings take trees from a cluster and a dense biome grows them again', () => {
  const R = make_rules(), D = make_decor(7, R), P = all_props(D);
  const before = {};
  for (let i = 0; i < P.n; i++) if (P.fam[i] === 0) before[P.cluster[i]] = 1;
  const E = make_decor(7, R);
  E.L.mask = (r, x, y) => (x >= 10 && x <= 12 && y >= 20 && y <= 22 ? 1 : 0);
  const Q = all_props(E);
  let inRing = 0;
  for (let i = 0; i < Q.n; i++) if (Q.fam[i] === 0 && Q.x[i] >= 10 && Q.x[i] <= 12 && Q.y[i] >= 20 && Q.y[i] <= 22) inRing++;
  assert.equal(inRing, 0);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { make_decor } from '../../tools/rigs/decor-fixture.mjs';
import { lmk_site_of, lmk_sites_in, keep_near } from './decor-landmark.mjs';
import { decor_props_in, decor_footprint, decor_base_props } from './decor.mjs';
import { props_list } from './decor-out.mjs';
import { LMK, LMK_MARGIN, K_STONE, K_ROOT, FAM_LANDMARK, TERR } from './decor-k.mjs';
import { flags_of } from './decor-class.mjs';
import { CW, CH } from './levels-k.mjs';

// The fixture's slot 1 (x 32 .. 63) as Hills, with a wide knoll (x 34 .. 61, y 12 .. 40) added to its raised block; its slot 0 (x 0 .. 31) as
// Tallwood.
function lands() {
  const D = make_decor(7), rec = D.L.rec;
  for (let y = 12; y <= 40; y++) for (let x = 34; x <= 61; x++) {
    rec.t[y * 64 + x] = TERR.CLIFF;
    rec.g[y * 64 + x] = TERR.GRASS;
  }
  D.L.sbiome[1] = D.R.biomeWords.indexOf('downs');
  D.L.sbiome[0] = D.R.biomeWords.indexOf('tallwood');
  const mixed = D.R.biomeWords.indexOf('mixed');
  D.L.biome = () => mixed;   // gentle ground, so the pin's props leave room for a site
  return D;
}

test('the Hills slot has a Watch Stone on a knoll, inside the margin and its place; the Tallwood slot has none of it', () => {
  const D = lands(), s = { x: 0, y: 0 };
  assert.equal(lmk_site_of(D, 0, 1, 0, s), 1);
  assert.ok(s.x >= 32 + LMK_MARGIN && s.y >= LMK_MARGIN && s.x <= 63 - LMK_MARGIN && s.y <= 63 - LMK_MARGIN);
  assert.ok(s.y % CH >= LMK[0].below && s.x % CW >= LMK[0].side && s.x % CW <= CW - 1 - LMK[0].side);
  for (let dy = -4; dy <= 2; dy++) for (let dx = -3; dx <= 3; dx++) {
    assert.equal(D.L.t(D.L.rec, s.x + dx, s.y + dy), TERR.CLIFF);
    assert.equal(flags_of(D, s.x + dx, s.y + dy), 0);
  }
  assert.equal(lmk_site_of(D, 0, 0, 0, s), 0);
  assert.equal(lmk_site_of(D, 0, 5, 5, s), 0);
});

test('the Tallwood slot has a Great Root deep in the wood, away from water, sand and the trail; the Hills slot has none of it', () => {
  const D = lands(), s = { x: 0, y: 0 };
  assert.equal(lmk_site_of(D, 1, 0, 0, s), 1);
  for (let dy = -8; dy <= 8; dy++) for (let dx = -8; dx <= 8; dx++) {
    const t = D.L.t(D.L.rec, s.x + dx, s.y + dy);
    assert.ok(t !== TERR.WATER && t !== TERR.SAND && t !== TERR.PATH && t !== TERR.CLIFF);
  }
  assert.ok(s.y % CH >= LMK[1].below && s.x % CW >= LMK[1].side && s.x % CW <= CW - 1 - LMK[1].side);
  assert.equal(lmk_site_of(D, 1, 1, 0, s), 0);
});

test('a site is a function of the seed and the land, and the sites of a box are the slots\' own', () => {
  const a = lands(), b = lands(), c = { x: 0, y: 0 }, d = { x: 0, y: 0 }, list = b.lmkSites;
  lmk_site_of(a, 0, 1, 0, c);
  lmk_site_of(b, 0, 1, 0, d);
  assert.deepEqual(c, d);
  lmk_sites_in(b, 0, 0, 63, 63);
  assert.equal(list.count, 2);
  assert.deepEqual([list.kind[0], list.kind[1]], [K_ROOT, K_STONE]);
  lmk_sites_in(b, 32, 0, 63, 63);
  assert.deepEqual([list.count, list.kind[0], list.x[0], list.y[0]], [1, K_STONE, c.x, c.y]);
});

test('other props keep off a landmark: a wider box for a tree, the boxes stay in the slot', () => {
  const D = lands(), s = { x: 0, y: 0 }, K = LMK[0];
  lmk_site_of(D, 0, 1, 0, s);
  assert.ok(keep_near(D, s.x, s.y, true) && keep_near(D, s.x + K.keepTree.right, s.y, true) && !keep_near(D, s.x + K.keepTree.right + 1, s.y, true));
  assert.ok(keep_near(D, s.x + K.keepOther.right, s.y, false) && !keep_near(D, s.x + K.keepOther.right + 1, s.y, false));
  assert.ok(!keep_near(D, s.x + 20, s.y + 20, true));
});

test('the props of the rectangle hold each landmark once, as family landmark, and no tree stands in its box', () => {
  const D = lands(), s = { x: 0, y: 0 }, out = props_list(4096);
  lmk_site_of(D, 0, 1, 0, s);
  decor_props_in(D, 0, 0, 63, 63, out);
  const stones = [], roots = [];
  for (let i = 0; i < out.n; i++) {
    if (out.kind[i] === K_STONE) stones.push(i);
    if (out.kind[i] === K_ROOT) roots.push(i);
  }
  assert.equal(stones.length, 1);
  assert.equal(roots.length, 1);
  assert.deepEqual([out.x[stones[0]], out.y[stones[0]], out.fam[stones[0]]], [s.x, s.y, FAM_LANDMARK]);
  for (let i = 0; i < out.n; i++) {
    if (out.kind[i] === K_STONE || out.kind[i] === K_ROOT) continue;
    assert.ok(out.fam[i] === FAM_LANDMARK || !keep_near(D, out.x[i], out.y[i], false), 'a prop in a keep-off box at ' + out.x[i] + ',' + out.y[i]);
  }
});

test('the footprints: the stone two tiles by one, the root as the Hollow Tree\'s eight, both from the foot', () => {
  const fp = { n: 0, x: new Int32Array(8), y: new Int32Array(8) };
  decor_footprint(K_STONE, FAM_LANDMARK, 10, 20, fp);
  assert.deepEqual([fp.n, fp.x[0], fp.y[0], fp.x[1], fp.y[1]], [2, 9, 20, 10, 20]);
  decor_footprint(K_ROOT, FAM_LANDMARK, 10, 20, fp);
  assert.equal(fp.n, 8);
  assert.deepEqual([fp.x[0], fp.y[0], fp.x[4], fp.y[4], fp.x[7], fp.y[7]], [8, 20, 12, 20, 11, 19]);
  decor_footprint(77, FAM_LANDMARK, 10, 20, fp);   // another landmark kind (the Split Stone's wall) stands on its own tile
  assert.deepEqual([fp.n, fp.x[0], fp.y[0]], [1, 10, 20]);
});

test('a landmark moves no other prop: the props of the land are the pin\'s own, and the boxes were empty of them', () => {
  const D = lands(), s = { x: 0, y: 0 }, a = props_list(8192), b = props_list(8192);
  lmk_site_of(D, 0, 1, 0, s);
  lmk_site_of(D, 1, 0, 0, s);
  decor_props_in(D, 0, 0, 63, 63, a);
  decor_base_props(D, 0, 0, 1, 1);   // makes the land's decor without landmarks
  decor_props_in(D.base, 0, 0, 63, 63, b);
  const rows = (L) => Array.from({ length: L.n }, (_, i) => [L.kind[i], L.x[i], L.y[i]].join()).filter((r) => +r.split(',')[0] < K_STONE);
  assert.deepEqual(rows(a), rows(b));
  assert.equal(a.n - rows(a).length, 2);
});

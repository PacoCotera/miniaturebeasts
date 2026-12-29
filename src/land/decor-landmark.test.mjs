import test from 'node:test';
import assert from 'node:assert/strict';
import { make_decor } from '../../tools/rigs/decor-fixture.mjs';
import { lmk_sites_in, lmk_clears } from './decor-landmark.mjs';
import { slot_find } from './decor-hollow.mjs';
import { decor_props_in, decor_footprint, decor_base_props } from './decor.mjs';
import { props_list } from './decor-out.mjs';
import { LMK, LMK_MARGIN, K_STONE, K_ROOT, FAM_LANDMARK, FAM_TREES, TERR } from './decor-k.mjs';
import { flags_of } from './decor-class.mjs';
import { CW, CH } from './levels-k.mjs';

// The site of the kind (its index in LMK) in the atlas place (ax, ay): 1 and out { x, y }, or 0.
function lmk_site_of(decor, k, ax, ay, out) {
  const land = decor.L, slot = slot_find(land, ax, ay);
  if (slot < 0) return 0;
  lmk_sites_in(decor, land.sx0[slot], land.sy0[slot], land.sx1[slot], land.sy1[slot]);
  const sites = decor.lmkSites;
  for (let i = 0; i < sites.count; i++) {
    if (sites.kind[i] !== LMK[k].kind || sites.x[i] < land.sx0[slot] || sites.x[i] > land.sx1[slot]) continue;
    if (sites.y[i] < land.sy0[slot] || sites.y[i] > land.sy1[slot]) continue;
    out.x = sites.x[i];
    out.y = sites.y[i];
    return 1;
  }
  return 0;
}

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
  const mixed = D.R.biomeWords.indexOf('mixed'), gentle = D.R.biomeWords.indexOf('tallwood');
  D.L.biome = (rec, x) => (x < 32 ? gentle : mixed);   // gentle ground (little tall grass), so the pin's props leave room for a site
  return D;
}

// The picture lies whole in its place: its foot is above, below and side tiles from the edges.
function whole_in_place(site, spec) {
  const col = site.x % CW, row = site.y % CH;
  return row >= spec.above && row <= CH - 1 - spec.below && col >= spec.side && col <= CW - 1 - spec.side;
}

test('the Hills slot has a Watch Stone on a knoll, inside the margin and its place; the Tallwood slot has none of it', () => {
  const D = lands(), s = { x: 0, y: 0 };
  assert.equal(lmk_site_of(D, 0, 1, 0, s), 1);
  assert.ok(s.x >= 32 + LMK_MARGIN && s.y >= LMK_MARGIN && s.x <= 63 - LMK_MARGIN && s.y <= 63 - LMK_MARGIN);
  assert.ok(whole_in_place(s, LMK[0]));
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
  assert.ok(whole_in_place(s, LMK[1]));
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

test('the Great Root clears the trees of its box and no other prop; the Watch Stone clears nothing', () => {
  const D = lands(), stone = { x: 0, y: 0 }, root = { x: 0, y: 0 }, box = LMK[1].keep;
  lmk_site_of(D, 0, 1, 0, stone);
  lmk_site_of(D, 1, 0, 0, root);
  assert.ok(lmk_clears(D, root.x, root.y) && lmk_clears(D, root.x + box.right, root.y - box.up));
  assert.ok(lmk_clears(D, root.x - box.left, root.y + box.down));
  assert.ok(!lmk_clears(D, root.x + box.right + 1, root.y) && !lmk_clears(D, root.x, root.y + box.down + 1));
  assert.ok(!lmk_clears(D, stone.x, stone.y) && !lmk_clears(D, 50, 50));
});

test('the props of the rectangle hold each landmark once, as family landmark, and no tree stands in the root\'s box', () => {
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
  for (let i = 0; i < out.n; i++) assert.ok(out.fam[i] !== FAM_TREES || !lmk_clears(D, out.x[i], out.y[i]));
});

test('the footprints: the stone two tiles by one, the root three wide with five above, both from the foot', () => {
  const fp = { n: 0, x: new Int32Array(8), y: new Int32Array(8) };
  decor_footprint(K_STONE, FAM_LANDMARK, 10, 20, fp);
  assert.deepEqual([fp.n, fp.x[0], fp.y[0], fp.x[1], fp.y[1]], [2, 9, 20, 10, 20]);
  decor_footprint(K_ROOT, FAM_LANDMARK, 10, 20, fp);
  assert.equal(fp.n, 8);
  assert.deepEqual([fp.x[0], fp.y[0], fp.x[3], fp.y[3], fp.x[7], fp.y[7]], [9, 20, 8, 19, 12, 19]);
  decor_footprint(77, FAM_LANDMARK, 10, 20, fp);   // another landmark kind (the Split Stone's wall) stands on its own tile
  assert.deepEqual([fp.n, fp.x[0], fp.y[0]], [1, 10, 20]);
});

test('a landmark moves no other prop: the props of the land are the pin\'s own less the root\'s trees', () => {
  const D = lands(), s = { x: 0, y: 0 }, a = props_list(8192), b = props_list(8192);
  lmk_site_of(D, 0, 1, 0, s);
  lmk_site_of(D, 1, 0, 0, s);
  decor_props_in(D, 0, 0, 63, 63, a);
  decor_base_props(D, 0, 0, 1, 1);   // makes the land's decor without landmarks
  decor_props_in(D.base, 0, 0, 63, 63, b);
  const rows = (list, drop) => Array.from({ length: list.n }, (_, i) => i).filter((i) => list.kind[i] < K_STONE &&
    !(drop && list.fam[i] === FAM_TREES && lmk_clears(D, list.x[i], list.y[i]))).map((i) => [list.kind[i], list.x[i], list.y[i]].join());
  assert.deepEqual(rows(a, false), rows(b, true));
  assert.equal(a.n - rows(a, false).length, 2);
});

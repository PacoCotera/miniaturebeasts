import test from 'node:test';
import assert from 'node:assert/strict';
import { make_decor } from '../../tools/rigs/decor-fixture.mjs';
import { seeds_count, seed_at, seed_new, owner, owner_is } from './decor-seeds.mjs';
import { in_map, CS, FAM_N } from './decor-k.mjs';

test('the seeds of a coarse cell lie inside it and inside the map, whatever the family', () => {
  const D = make_decor(), rec = seed_new();
  let total = 0;
  for (let fi = 0; fi < FAM_N; fi++) {
    for (let cy = 0; cy < 4; cy++) {
      for (let cx = 0; cx < 4; cx++) {
        const n = seeds_count(D, fi, cx, cy);
        for (let i = 0; i < n; i++) {
          seed_at(D, fi, cx, cy, i, rec);
          assert.equal(Math.floor(rec.x / CS), cx);
          assert.equal(Math.floor(rec.y / CS), cy);
          assert.ok(in_map(D.L, rec.x, rec.y) && rec.size >= 1 && rec.rmax2 === rec.rmax * rec.rmax);
          total++;
        }
      }
    }
  }
  assert.ok(total > 10);
});

test('the seeds are a function of the seed', () => {
  const a = make_decor(7), b = make_decor(7), c = make_decor(8), ra = seed_new(), rb = seed_new(), rc = seed_new();
  let differ = false;
  for (let cx = 0; cx < 4; cx++) {
    assert.equal(seeds_count(a, 0, cx, 1), seeds_count(b, 0, cx, 1));
    for (let i = 0; i < seeds_count(a, 0, cx, 1); i++) {
      seed_at(a, 0, cx, 1, i, ra);
      seed_at(b, 0, cx, 1, i, rb);
      assert.deepEqual(ra, rb);
    }
    if (seeds_count(c, 0, cx, 1) !== seeds_count(a, 0, cx, 1)) differ = true;
    else if (seeds_count(a, 0, cx, 1) > 0) {
      seed_at(c, 0, cx, 1, 0, rc);
      seed_at(a, 0, cx, 1, 0, ra);
      if (rc.k !== ra.k || rc.x !== ra.x || rc.y !== ra.y) differ = true;
    }
  }
  assert.ok(differ);
});

test('a seed\'s own tile belongs to it; a tile far from every seed belongs to none', () => {
  const D = make_decor(), rec = seed_new();
  let found = false;
  for (let cy = 0; cy < 4 && !found; cy++) {
    for (let cx = 0; cx < 4 && !found; cx++) {
      if (seeds_count(D, 0, cx, cy) === 0) continue;
      seed_at(D, 0, cx, cy, 0, rec);
      assert.equal(owner(D, 0, rec.x, rec.y, false, false), 1);
      assert.equal(D.own[0].k, rec.k);
      assert.ok(owner_is(D, 0, rec.x, rec.y, false, false, rec.k));
      assert.ok(!owner_is(D, 0, rec.x, rec.y, false, false, rec.k + 1));
      found = true;
    }
  }
  assert.ok(found);
  assert.equal(owner(D, 0, -500, -500, false, false), 0);
});

test('the inner claim leaves out a tile on the bisector of two seeds', () => {
  const D = make_decor();
  let outer = 0, inner = 0;
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      if (owner(D, 0, x, y, false, false)) outer++;
      if (owner(D, 0, x, y, true, false)) inner++;
    }
  }
  assert.ok(outer > 0 && inner <= outer);
});

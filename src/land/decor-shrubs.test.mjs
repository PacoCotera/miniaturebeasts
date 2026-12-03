import test from 'node:test';
import assert from 'node:assert/strict';
import { make_decor } from '../../tools/rigs/decor-fixture.mjs';
import { shrubs_make, shrub_at } from './decor-shrubs.mjs';
import { make_rules } from '../../tools/rigs/decor-fixture.mjs';
import { TERR } from './decor-k.mjs';

function shrub_tiles(D) {
  const out = [];
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (shrub_at(D, x, y)) out.push([x, y]);
  return out;
}

test('shrubs stand on scrub only, and the fixture\'s one scrub patch holds some', () => {
  const D = make_decor(), list = shrub_tiles(D);
  assert.ok(list.length > 3);
  for (const [x, y] of list) {
    assert.equal(D.L.g(D.L.rec, x, y), TERR.SCRUB);
    assert.ok(x >= 30 && x <= 38 && y >= 50 && y <= 58);
  }
});

test('no two shrubs stand side by side', () => {
  const D = make_decor(), list = shrub_tiles(D), at = new Set(list.map(([x, y]) => x + ',' + y));
  for (const [x, y] of list) {
    assert.ok(!at.has(x + 1 + ',' + y));
    assert.ok(!at.has(x + ',' + (y + 1)));
  }
});

test('the answer is a function of the world: asked in another order, or by another decor, it is the same', () => {
  const a = make_decor(7), b = make_decor(7), la = shrub_tiles(a), lb = [];
  for (let y = 63; y >= 0; y--) for (let x = 63; x >= 0; x--) if (shrub_at(b, x, y)) lb.push([x, y]);
  assert.deepEqual(lb.reverse(), la);
});

test('a scrub patch with no eligible tile takes one shrub on a tile of its own', () => {
  const R = make_rules(), D = make_decor(7, R);
  D.L.rec.t[5 * 64 + 5] = TERR.SCRUB;
  D.L.rec.g[5 * 64 + 5] = TERR.SCRUB;
  D.L.rec.t[5 * 64 + 6] = TERR.SCRUB;
  D.L.rec.g[5 * 64 + 6] = TERR.SCRUB;
  D.shrubs = shrubs_make(R);
  const taken = [shrub_at(D, 5, 5), shrub_at(D, 6, 5)];
  assert.equal(taken.filter(Boolean).length, 1);
});

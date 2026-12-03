import test from 'node:test';
import assert from 'node:assert/strict';
import { make_rules, make_land } from '../../tools/rigs/decor-fixture.mjs';
import { TERR } from './decor-k.mjs';

test('the fixture land: a pond, a path, a raised block, and the rules in their order', () => {
  const R = make_rules(), L = make_land(R);
  assert.equal(L.t(L.rec, 22, 22), TERR.WATER);
  assert.equal(L.t(L.rec, 19, 22), TERR.SAND);
  assert.equal(L.t(L.rec, 30, 10), TERR.PATH);
  assert.equal(L.t(L.rec, 45, 40), TERR.CLIFF);
  assert.equal(L.g(L.rec, 45, 40), TERR.GRASS);
  assert.equal(L.t(L.rec, -1, 3), TERR.THICKET);
  assert.equal(L.biome(L.rec, 5, 5), R.biomeWords.indexOf('woods'));
  assert.equal(R.biomeWords[0], 'mixed');
});

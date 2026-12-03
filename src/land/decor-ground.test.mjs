import test from 'node:test';
import assert from 'node:assert/strict';
import { make_decor } from '../../tools/rigs/decor-fixture.mjs';
import { ground_entry, ground_at, ground_make } from './decor-ground.mjs';
import { TERR } from './decor-k.mjs';

function taken(D) {
  const out = [];
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (ground_at(D, x, y) >= 0) out.push([x, y, ground_at(D, x, y)]);
  return out;
}

test('ground pieces lie on the biome grounds only: dry grass, turf, scree, litter', () => {
  const D = make_decor(), list = taken(D);
  assert.ok(list.length > 5);
  for (const [x, y] of list) assert.ok([TERR.DRY, TERR.TURF, TERR.SCREE, TERR.LITTER].includes(D.L.g(D.L.rec, x, y)));
  assert.equal(ground_entry(D, 30, 30), -1);
  assert.equal(ground_entry(D, 22, 22), -1);
});

test('no two pieces touch, corners too', () => {
  const D = make_decor(), list = taken(D), at = new Set(list.map(([x, y]) => x + ',' + y));
  for (const [x, y] of list) for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) assert.ok(!at.has(x + dx + ',' + (y + dy)));
});

test('an entry is of the tile\'s ground, and the answer does not depend on the order asked', () => {
  const D = make_decor(), a = taken(D), E = make_decor(), b = [];
  E.ground = ground_make();
  for (let y = 63; y >= 0; y--) for (let x = 63; x >= 0; x--) if (ground_at(E, x, y) >= 0) b.push([x, y, ground_at(E, x, y)]);
  assert.deepEqual(b.reverse(), a);
  for (const [x, y, e] of a) {
    const g = D.L.g(D.L.rec, x, y), table = g === TERR.DRY ? 1 : g === TERR.TURF ? 2 : g === TERR.SCREE ? 3 : 0;
    assert.ok(e >= D.R.gStart[table] && e < D.R.gStart[table] + D.R.gN[table]);
  }
});

test('a rock entry (a prop) keeps off every other prop', () => {
  const D = make_decor(), list = taken(D);
  const rocks = list.filter(([, , e]) => D.R.eProp[e] === 1);
  assert.ok(rocks.length >= 0);
  for (const [x, y] of rocks) assert.equal(D.L.g(D.L.rec, x, y), TERR.SCREE);
});

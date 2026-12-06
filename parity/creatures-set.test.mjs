import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creatures_reference, creatures_rewrite } from './creatures-set.mjs';
import { creature_new } from '../src/state/creature.mjs';
import { ST_IDLE } from '../src/data/creatures.mjs';

const loika = { id: 102, sp: 0, x: 2, y: 7, st: 'idle', hide: 0, gone: 0, face: 1 };
const second = { id: 532, sp: 2, x: 8, y: 26, st: 'idle', hide: 0, gone: 0, face: 1 };

function place_with(list) {
  const pl = creature_new();
  list.forEach((c, i) => {
    pl.cr_sp[i] = c.sp;
    pl.cr_x[i] = c.x;
    pl.cr_y[i] = c.y;
    pl.cr_face[i] = c.face;
    pl.cr_st[i] = ST_IDLE;
  });
  pl.cr_n = list.length;
  return pl;
}

test('a second creature on the reference only makes the sets differ', () => {
  const want = creatures_reference([loika, second]);
  const got = creatures_rewrite(place_with([loika]));
  assert.notDeepEqual(want, got);
  assert.equal(want.length, 2);
  assert.equal(got.length, 1);
});

test('the same creatures on both sides are equal, in any order', () => {
  assert.deepEqual(creatures_reference([loika]), creatures_rewrite(place_with([loika])));
  const other = { ...loika, x: 5, y: 5 };
  assert.deepEqual(creatures_reference([loika, other]), creatures_reference([other, loika]));
  assert.deepEqual(creatures_reference([loika, other]), creatures_rewrite(place_with([other, loika])));
});

test('no creature on either side is equal', () => {
  assert.deepEqual(creatures_reference([]), creatures_rewrite(place_with([])));
});

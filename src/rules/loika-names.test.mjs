// Unit tests of the names a wild Loika takes. The reference's own answers for the whole of the 48 seeds are held by parity/check-names.mjs; here: the order is the whole table, seed 1's first Loikas are the reference's,
// a name taken is passed over, and a record taken up names who was met again.
// Run: node --test src/rules/loika-names.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { names_order, names_free, names_replay } from './loika-names.mjs';
import { night_new, night_met_add } from '../state/night.mjs';
import { LOIKA_NAMES, LOIKA_NAME_COUNT, loika_name, loika_name_of } from '../data/loika-names.mjs';
import { ID_MAX } from '../data/night.mjs';

const R = { loika_rank: null, name_order: new Uint8Array(LOIKA_NAME_COUNT) };   // the realm the tests name from

// A realm of 100 Loikas with ids 5, 10, 15, ...: the Loika of id 5 * (k + 1) has rank k.
function realm_night(seed) {
  const n = night_new();
  const rank = new Int16Array(ID_MAX).fill(-1);
  for (let k = 0; k < 60; k++) rank[5 * (k + 1)] = k;
  R.loika_rank = rank;
  names_order(seed, R.name_order);
  return n;
}

test('the realm\'s order holds each name of the table once', () => {
  for (const seed of [1, 6, 20, 75]) {
    const order = new Uint8Array(LOIKA_NAME_COUNT);
    names_order(seed, order);
    assert.deepEqual(Array.from(order).sort((a, b) => a - b), Array.from({ length: LOIKA_NAME_COUNT }, (_, i) => i));
  }
});

test('seed 1\'s Loikas by rank take the names the reference gives them', () => {
  const n = realm_night(1);
  assert.deepEqual([0, 1, 2, 3, 4].map((k) => LOIKA_NAMES[R.name_order[k]]), ['Osier', 'Lark', 'Clover', 'Gale', 'Kestrel']);
  assert.equal(loika_name_of(names_free(R, n, 5, 0)), 'Osier');
});

test('a name a met Loika has is passed over: the next in the realm\'s order', () => {
  const n = realm_night(1);
  night_met_add(n, 5, names_free(R, n, 5, n.met_n));   // rank 0
  const late = 5 * (LOIKA_NAME_COUNT + 1);          // rank 44: her seeded name is rank 0's
  assert.equal(loika_name_of(names_free(R, n, late, n.met_n)), LOIKA_NAMES[R.name_order[1]]);
  assert.equal(loika_name_of(names_free(R, n, late, 0)), LOIKA_NAMES[R.name_order[0]]);   // nobody met before her: it is hers
});

test('before she is met she is "a Loika"; once met, her name', () => {
  const n = realm_night(6);
  assert.equal(loika_name(n.name_no, 10), 'a Loika');
  night_met_add(n, 10, names_free(R, n, 10, n.met_n));
  assert.equal(loika_name(n.name_no, 10), LOIKA_NAMES[R.name_order[1]]);
});

test('a record taken up names who was met again, in the order met', () => {
  const n = realm_night(24);
  for (const id of [50, 5, 50 + 5 * LOIKA_NAME_COUNT]) night_met_add(n, id, names_free(R, n, id, n.met_n));
  const was = Array.from(n.name_no);
  n.name_no.fill(0);
  names_replay(R, n);
  assert.deepEqual(Array.from(n.name_no), was);
});

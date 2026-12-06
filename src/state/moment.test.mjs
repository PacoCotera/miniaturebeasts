// Unit tests of state/moment.mjs: the acts of each creature by its id, the ids of a creature that came in from the next cell included.
// Run: node --test src/state/moment.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { moment_new, moment_mark, moment_acts_of, moment_clear } from './moment.mjs';
import { ID_MAX, REALM_ID_N, VISITOR_ID_BASE, MOMENT_ID_N } from '../data/night.mjs';
import { MOMENT_ACT_EAT, MOMENT_ACT_SETTLE } from '../data/creatures.mjs';

test('the table holds every realm id and a place for each visitor by the id it had there', () => {
  const moment = moment_new();
  assert.equal(moment.acts.length, MOMENT_ID_N);
  assert.equal(MOMENT_ID_N, 2 * REALM_ID_N);
  assert.equal(REALM_ID_N > ID_MAX, true, 'the realm lists creatures of other kinds with ids past the Loikas\'');
});

test('a creature of an id past the Loikas\' table keeps its acts, apart from a visitor of the same realm id', () => {
  const moment = moment_new();
  moment_mark(moment, 872, MOMENT_ACT_EAT);
  moment_mark(moment, VISITOR_ID_BASE + 872, MOMENT_ACT_SETTLE);
  assert.equal(moment_acts_of(moment, 872), MOMENT_ACT_EAT);
  assert.equal(moment_acts_of(moment, VISITOR_ID_BASE + 872), MOMENT_ACT_SETTLE);
  assert.equal(moment_acts_of(moment, 400), 0);
});

test('a visitor of the first and the last realm id have places of their own, and a set-out clears them', () => {
  const moment = moment_new();
  moment_mark(moment, VISITOR_ID_BASE, MOMENT_ACT_EAT);
  moment_mark(moment, VISITOR_ID_BASE + REALM_ID_N - 1, MOMENT_ACT_EAT);
  assert.equal(moment_acts_of(moment, 0), 0);
  assert.equal(moment_acts_of(moment, REALM_ID_N - 1), 0);
  assert.equal(moment_acts_of(moment, VISITOR_ID_BASE), MOMENT_ACT_EAT);
  moment_clear(moment);
  assert.equal(moment_acts_of(moment, VISITOR_ID_BASE), 0);
});

// Every field of the save record is in exactly one list of data/save-lands.mjs: the realm's, the land's (keeps, day or exp) or crosses.
// Run: node --test src/data/save-lands.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from '../store/save/record.mjs';
import { SAVE_REALM, SAVE_CROSSES, SAVE_LAND_KEEPS, SAVE_LAND_DAY, SAVE_LAND_EXP, SAVE_LAND } from './save-lands.mjs';

const LISTS = { SAVE_REALM, SAVE_CROSSES, SAVE_LAND_KEEPS, SAVE_LAND_DAY, SAVE_LAND_EXP };

test('every field of save_new() is in exactly one list, and no list names a field the record lacks', () => {
  const fields = Object.keys(save_new());
  const where = new Map();
  for (const [name, list] of Object.entries(LISTS)) {
    for (const field of list) {
      assert.ok(fields.includes(field), name + ' names ' + field + ', which save_new() does not have');
      assert.equal(where.has(field), false, field + ' is in ' + where.get(field) + ' and in ' + name);
      where.set(field, name);
    }
  }
  const none = fields.filter((field) => !where.has(field));
  assert.deepEqual(none, [], 'fields in no list: ' + none.join(' '));
});

test('the land\'s fields are the three land lists, in the record\'s order of kinds', () => {
  assert.deepEqual(SAVE_LAND, [...SAVE_LAND_KEEPS, ...SAVE_LAND_DAY, ...SAVE_LAND_EXP]);
  assert.equal(SAVE_LAND.length, 231);
});

test('the fields that name a land are the realm\'s: the list of open lands and the slot beside each pod, sample, Log row', () => {
  const LISTS_OF_LANDS = ['land_n', 'land_slot', 'land_walked', 'land_places', 'land_grounds', 'land_exp', 'land_away', 'pend_atlas'];
  for (const field of [...LISTS_OF_LANDS, 'book_atlas']) {
    assert.ok(SAVE_REALM.includes(field), field);
  }
  for (const field of ['hold_pod_atlas', 'hold_sample_atlas', 'hold_sample_name', 'hold_sample_sp']) {
    assert.ok(SAVE_CROSSES.includes(field), field);
  }
});

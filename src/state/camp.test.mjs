// Unit test of state/camp.mjs: a print keeps the wild one's id beside its haunt, night flag and tile, for every id of the realm's list.
// Run: node --test src/state/camp.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { camp_new, camp_set, camp_add, camp_id, camp_site, camp_night, camp_tile, camp_find } from './camp.mjs';
import { ID_MAX } from '../data/night.mjs';

test('a print of id 802 at site 3 reads back id 802 and site 3, with its night flag and tile', () => {
  const camp = camp_new();
  camp_set(camp, 5, 10, 11, 2);
  camp_add(camp, 802, 3, 1, 64 * 20 + 9);
  camp_add(camp, ID_MAX - 1, 200, 0, 4095);
  assert.deepEqual([camp_id(camp, 0), camp_site(camp, 0), camp_night(camp, 0), camp_tile(camp, 0)], [802, 3, 1, 64 * 20 + 9]);
  assert.deepEqual([camp_id(camp, 1), camp_site(camp, 1), camp_night(camp, 1), camp_tile(camp, 1)], [ID_MAX - 1, 200, 0, 4095]);
  assert.equal(camp_find(camp, 802, 3, 1), 0);
  assert.equal(camp_find(camp, 802, 3, 0), -1);
});

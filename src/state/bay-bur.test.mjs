// A crate's pods carry no `bur` (the reference's seal, index.html f901589 :3933, writes each pod's id, kind, ground, how, seed and place,
// and no `bur`): a dug pod sealed in a crate comes out of it as a pod from the ground, as the reference's does.
// Run: node --test src/state/bay-bur.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { bay_new, bay_seal, trip_new } from './bay.mjs';
import { hold_new, hold_pod_set_bur } from './hold.mjs';

test('a dug pod sealed in a crate keeps no burial: the crate has no such field', () => {
  const hold = hold_new();
  hold.pod_n = 1;
  hold_pod_set_bur(hold, 0, 1);
  const bay = bay_new();
  bay_seal(bay, hold, trip_new(), { num: 1, day_end: 0, explored: 0, of: 0 });
  assert.equal(bay.count, 1);
  assert.deepEqual(Object.keys(bay).filter((field) => /bur/.test(field)), []);
});

// The lines of her page in the text column, from the record of rules/her.mjs: when and where she was met, her state or when she was last seen.
// Run: node --test src/ui/her-record-lines.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { HER_FROM_FLAG, HER_FROM_NORTH, HER_FROM_EAST, HER_FROM_SOUTH, HER_FROM_WEST, HER_STATE_FED, HER_STATE_ASLEEP, HER_STATE_CASE } from '../data/her.mjs';
import { her_record_new } from '../rules/her.mjs';
import { her_lines } from './her-lines.mjs';

// The lines of a Loika met on day 2, turn 5, at the dawn part, in the meadow (land 0), where from the flag is `from`.
function met_lines(from, extra = {}) {
  const rec = Object.assign(her_record_new(), { met: 1, day: 2, turn: 5, part: 0, land: 0, from }, extra);
  const text = [];
  her_lines(rec, text);
  return text;
}

test('she was met on a day and turn, in a place, and the place lies in a way from the flag', () => {
  assert.deepEqual(met_lines(HER_FROM_FLAG).slice(0, 1), ['Met day 2 · T5 · dawn']);
  assert.ok(met_lines(HER_FROM_FLAG)[1].endsWith('at the flag'));
  assert.ok(met_lines(HER_FROM_NORTH)[1].endsWith('north of the flag'));
  assert.ok(met_lines(HER_FROM_EAST)[1].endsWith('east of the flag'));
  assert.ok(met_lines(HER_FROM_SOUTH)[1].endsWith('south of the flag'));
  assert.ok(met_lines(HER_FROM_WEST)[1].endsWith('west of the flag'));
});

test('her state takes the line a last sighting would have', () => {
  assert.equal(met_lines(HER_FROM_FLAG, { state: HER_STATE_FED })[2], 'Fed today');
  assert.equal(met_lines(HER_FROM_FLAG, { state: HER_STATE_ASLEEP })[2], 'asleep in her pod');
  assert.equal(met_lines(HER_FROM_FLAG, { state: HER_STATE_CASE })[2], 'in the Case');
});

test('last seen today names the place; an earlier day does not', () => {
  const today = met_lines(HER_FROM_FLAG, { seen: 1, seen_today: 1, seen_turn: 6, seen_land: 0 });
  assert.ok(today[2].startsWith('Last seen today'));
  assert.equal(today.length, 4, 'and the place she was last seen in');
  const earlier = met_lines(HER_FROM_FLAG, { seen: 1, seen_today: 0, seen_turn: 3 });
  assert.ok(earlier[2].startsWith('Last seen on an earlier day'));
  assert.equal(earlier.length, 3);
  assert.deepEqual(met_lines(HER_FROM_FLAG, { met: 0 }), [], 'a Loika not met has no line');
});

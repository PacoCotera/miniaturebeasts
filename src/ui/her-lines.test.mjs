// Unit tests of the lines of her page (ui/her-lines.mjs): the place of "last seen" stands on its own line for today and is left out for an
// earlier day. Run: node --test src/ui/her-lines.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { her_lines } from './her-lines.mjs';
import { WORD_HER_SEEN, WORD_HER_PLACE, WORD_HER_MET, WORD_HER_TURN } from '../data/her-words.mjs';
import { WORD_LAND_NAME } from '../data/words.mjs';
import { HER_STATE_NONE, HER_STATE_HOME } from '../data/her.mjs';

const seen = (today) => ({ met: 0, state: HER_STATE_NONE, seen: 1, seen_today: today, seen_turn: 7, seen_land: 1 });

test('seen today: the when-line, then the place on its own line', () => {
  const text = [];
  her_lines(seen(1), text);
  assert.deepEqual(text, [WORD_HER_SEEN[0] + WORD_HER_SEEN[1] + WORD_HER_MET[1] + WORD_HER_TURN + 7, WORD_HER_PLACE + WORD_LAND_NAME[1]]);
});

test('seen on an earlier day: the when-line and no place', () => {
  const text = [];
  her_lines(seen(0), text);
  assert.equal(text.length, 1);
  assert.ok(text[0].startsWith(WORD_HER_SEEN[0] + WORD_HER_SEEN[2]));
});

test('never seen: no line', () => {
  const text = ['stale'];
  her_lines({ ...seen(0), seen: 0 }, text);
  assert.equal(text.length, 0);
});

test('gone home: the line names the expedition she went home in (the reference: Gone home · day N)', () => {
  const text = [];
  her_lines({ ...seen(0), seen: 0, state: HER_STATE_HOME, home_day: 3 }, text);
  assert.deepEqual(text, ['Gone home · day 3']);
});

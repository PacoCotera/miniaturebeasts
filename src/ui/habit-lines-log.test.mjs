// Unit tests of the Log's three note rows in ui/habit-lines.mjs: the far or mid note, the crept-near row and the keepsake row.
// Run: node --test src/ui/habit-lines-log.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { habit_log_line, near_log_line, find_log_line, ease_say_line, habit_beat_line } from './habit-lines.mjs';
import { book_note_detail } from '../rules/book.mjs';
import { HAB_NONE, HAB_SLEEP, RANGE_FAR, RANGE_MID, ROW_NAP, ROW_SUN } from '../data/habit.mjs';
import { BEAT_TAKES_HER } from '../data/nap.mjs';
import { EASE_SAY_CALMED, EASE_SAY_CALMED_FIRST } from '../data/ease.mjs';
import { loika_name_of } from '../data/loika-names.mjs';
import { ITEM_WHISKER, ITEM_CLAW } from '../data/hold.mjs';

test('a far note that gave nothing says the shape; a sleeper that gave where she goes says it as the card does', () => {
  const still = habit_log_line('Pip', book_note_detail(HAB_NONE, RANGE_FAR, 0));
  assert.equal(still, 'Pip, keeping still, from far: a small shape in the grass.');
  assert.equal(habit_log_line('Pip', book_note_detail(HAB_SLEEP, RANGE_FAR, 4)),
    'Pip, curling up to sleep, from far: where she goes at first light.');
});

test('a mid note that gave her coat says so', () => {
  assert.equal(habit_log_line('Pip', book_note_detail(HAB_NONE, RANGE_MID, 1)), 'Pip, keeping still, from mid range: her coat.');
});

test('the crept-near row and the keepsake rows', () => {
  assert.equal(near_log_line('Pip'), 'Crept to two steps from Pip.');
  assert.equal(find_log_line('Pip', ITEM_WHISKER), 'Pip left a whisker. In the case.');
  assert.equal(find_log_line('Pip', ITEM_CLAW), 'Pip left a shed claw. In the case.');
});

test('under the partner\'s calm: the wild one only lifts her ears; the first time the partner keeps her calm; no name, her kind', () => {
  const names = Uint16Array.from([0, 0, 0, 0, 0, 0, 0, 0, 5]);
  const st = (id, b) => ({ names, msg_a: id, msg_b: b, pt_name: 'Tita' });
  const wild = loika_name_of(5);
  assert.equal(ease_say_line(st(8, EASE_SAY_CALMED)), wild + ' only lifts her ears.');
  assert.equal(ease_say_line(st(8, EASE_SAY_CALMED_FIRST)), wild + ' only lifts her ears. Tita keeps her calm.');
  assert.equal(ease_say_line(st(3, EASE_SAY_CALMED)), 'The Loika only lifts her ears.');
});

test('her nap\'s fourth beat says his press takes her up only when the note says so; no other beat or habit does', () => {
  const beat = (n, row) => habit_beat_line({ msg_a: n | (5 << 3), msg_b: row | BEAT_TAKES_HER });
  assert.equal(beat(3, ROW_NAP), 'she is asleep \u00b7 \u2713 takes her up before she wakes');
  assert.equal(habit_beat_line({ msg_a: 3 | (5 << 3), msg_b: ROW_NAP }), 'she is asleep');
  assert.equal(beat(2, ROW_NAP), 'her nose goes under her fleece');
  assert.equal(beat(3, ROW_SUN), habit_beat_line({ msg_a: 3 | (5 << 3), msg_b: ROW_SUN }));
});

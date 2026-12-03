// Unit tests of the Log's three note rows in ui/habit-lines.mjs: the far or mid note, the crept-near row and the keepsake row.
// Run: node --test src/ui/habit-lines-log.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { habit_log_line, near_log_line, find_log_line } from './habit-lines.mjs';
import { book_note_detail } from '../rules/book.mjs';
import { HAB_NONE, HAB_SLEEP, RANGE_FAR, RANGE_MID } from '../data/habit.mjs';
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

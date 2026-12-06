// Unit tests of rules/note.mjs: the note's tables, the 24 answers of the reference's givesAt and sleeperGives typed out (parity/check-note-gives.mjs
// runs them against the reference's module). Run: node --test src/rules/note.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { note_range, note_gives, note_sleeper } from './note.mjs';
import { RANGE_FAR, RANGE_MID, RANGE_NEAR, GOT_COAT, GOT_FACE, GOT_PLACE, NOTE_KEEPSAKE } from '../data/habit.mjs';
import { PART_DUSK, PART_NIGHT } from '../data/day.mjs';

test('the range is far over 5 tiles, mid from 3 to 5, near 2 or closer', () => {
  assert.deepEqual([0, 1, 2, 3, 5, 6, 12].map(note_range), [RANGE_NEAR, RANGE_NEAR, RANGE_NEAR, RANGE_MID, RANGE_MID, RANGE_FAR, RANGE_FAR]);
});

test('a note gives, by range, clear air and the hour: far where she goes in clear air by day, mid her coat, near her face', () => {
  // [range, clear, by_day, gives]
  const rows = [
    [RANGE_FAR, 1, 1, GOT_PLACE], [RANGE_FAR, 1, 0, 0], [RANGE_FAR, 0, 1, 0], [RANGE_FAR, 0, 0, 0],
    [RANGE_MID, 1, 1, GOT_COAT], [RANGE_MID, 1, 0, GOT_COAT], [RANGE_MID, 0, 1, GOT_COAT], [RANGE_MID, 0, 0, GOT_COAT],
    [RANGE_NEAR, 1, 1, GOT_FACE], [RANGE_NEAR, 1, 0, GOT_FACE], [RANGE_NEAR, 0, 1, GOT_FACE], [RANGE_NEAR, 0, 0, GOT_FACE],
  ];
  for (const [range, clear, by_day, gives] of rows) assert.equal(note_gives(range, clear, by_day), gives, [range, clear, by_day].join());
});

test('a note on a sleeper gives her coat from mid at dusk, never her face; the keepsake from near unless she is stirred', () => {
  // [range, part, stirred, gives]
  const rows = [
    [RANGE_FAR, PART_DUSK, 0, 0], [RANGE_FAR, PART_DUSK, 1, 0], [RANGE_FAR, PART_NIGHT, 0, 0], [RANGE_FAR, PART_NIGHT, 1, 0],
    [RANGE_MID, PART_DUSK, 0, GOT_COAT], [RANGE_MID, PART_DUSK, 1, GOT_COAT], [RANGE_MID, PART_NIGHT, 0, 0], [RANGE_MID, PART_NIGHT, 1, 0],
    [RANGE_NEAR, PART_DUSK, 0, GOT_COAT | NOTE_KEEPSAKE], [RANGE_NEAR, PART_DUSK, 1, GOT_COAT],
    [RANGE_NEAR, PART_NIGHT, 0, NOTE_KEEPSAKE], [RANGE_NEAR, PART_NIGHT, 1, 0],
  ];
  for (const [range, part, stirred, gives] of rows) assert.equal(note_sleeper(range, part, stirred), gives, [range, part, stirred].join());
});

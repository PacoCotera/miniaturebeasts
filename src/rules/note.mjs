// Noting a habit (the reference's habits.mjs rangeOf, givesAt, sleeperGives and index.html noteHabit :2290). The tables are pure: what a
// note gives is a function of the range, the air, the hour and whether she is stirred. What a note gives is the GOT_* bits of
// data/habit.mjs; a sleeper's note may also leave a keepsake, the one more bit NOTE_KEEPSAKE beside them.
import {
  RANGE_FAR, RANGE_MID, RANGE_NEAR, RANGE_FAR_OVER, RANGE_MID_FROM, GOT_COAT, GOT_FACE, GOT_PLACE, NOTE_KEEPSAKE,
} from '../data/habit.mjs';
import { PART_DUSK } from '../data/day.mjs';

// The range of a note: far is more than 5 tiles, mid 3 to 5, near 2 or closer. d: the larger of the two distances.
export function note_range(d) {
  if (d > RANGE_FAR_OVER) return RANGE_FAR;
  return d >= RANGE_MID_FROM ? RANGE_MID : RANGE_NEAR;
}

// What a note gives by range (the range rule 3A): far, where she goes, in clear air and by day; else the shape only (nothing). Mid her
// coat, in any air; near her face. `clear`: no rain and no fog (weather only); `by_day`: false from dusk on, the hour is its own test.
export function note_gives(range, clear, by_day) {
  if (range === RANGE_FAR) return clear !== 0 && by_day !== 0 ? GOT_PLACE : 0;
  return range === RANGE_MID ? GOT_COAT : GOT_FACE;
}

// What a note on a sleeper gives (curled at her bed, from dusk through the night): her coat from mid while it is still dusk, never her
// face, never by night; the keepsake from near and not while she is stirred (her ease is ears up): near is not the easy range.
export function note_sleeper(range, part, stirred) {
  const gives = part === PART_DUSK && range !== RANGE_FAR ? GOT_COAT : 0;
  return range === RANGE_NEAR && stirred === 0 ? gives | NOTE_KEEPSAKE : gives;
}

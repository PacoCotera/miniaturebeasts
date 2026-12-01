// The day's light as rules: what a count of light spent since dawn means (the part of day, the light a place takes from the clock, how far the next change is), and spending it.
// An act spends its cost through day_spend: crossing into dusk or night says so once, and the 600th light ends the day (the night passes, a new day starts at dawn, every picked bush bears again).
// Writes only through state/; events out: EV_PART, EV_DAY_TURNED; its notes join the press's (rules/notes.mjs makes the line): the day's outrank the Call's and a take's.
import {
  DAY_LIGHT, DAY_PART_N, PART_DAWN, PART_DUSK, PART_NIGHT, PART_FROM, PART_LEN, DAWN_DUSK_UNTIL,
  LEVEL_CLEAR, LEVEL_NIGHT, LEVEL_DUSK, EV_PART, EV_DAY_TURNED, MSG_DUSK, MSG_NIGHT, MSG_NEW_DAY, MSG_TURN_FRUIT, MSG_TURN_QUIET,
  NOTE_PRI_DAY, NOTE_PRI_NEW_DAY,
} from '../data/day.mjs';
import { game_light_spend, game_day_turn, game_set_bare, game_note_add, game_emit } from '../state/game.mjs';

// The part of day after `spent` light is gone: 0 at dawn, the last light is night. Out of range reads as the nearest end.
export function day_part(spent) {
  let part = 0;
  for (let i = 1; i < DAY_PART_N; i++) if (spent >= PART_FROM[i]) part = i;
  return part;
}

// How far the clock is from the night (before it starts) or from dawn (at night), as the reference's clockToNext.
export function day_to_next(spent) {
  const night_at = DAY_LIGHT - PART_LEN[PART_NIGHT];
  if (spent < night_at) return night_at - spent;
  return Math.max(0, DAY_LIGHT - spent);
}

// The light level the clock gives a place under the sky: night 5, dusk 6, the first half of the dawn dusk's too (so the night does not jump to full day), the rest of the day clear.
export function day_level(spent) {
  const part = day_part(spent);
  if (part === PART_NIGHT) return LEVEL_NIGHT;
  if (part === PART_DUSK) return LEVEL_DUSK;
  if (part === PART_DAWN) return spent < DAWN_DUSK_UNTIL ? LEVEL_DUSK : LEVEL_CLEAR;
  return LEVEL_CLEAR;
}

// The night passes: a new day at dawn where the explorer stands. Every picked bush bears again by the next day (the reference's world turn); the rest of the world's turn (creatures, a bloom) is step 6's.
function day_turn(g, lv) {
  let borne = 0;
  for (let s = 0; s < lv.feat_n; s++) {
    borne += g.bare[s];
    game_set_bare(g, s, 0);
  }
  game_day_turn(g);
  game_note_add(g, MSG_NEW_DAY, PART_DAWN, 0, NOTE_PRI_NEW_DAY, 0);
  if (borne > 0) game_note_add(g, MSG_TURN_FRUIT, borne, 0, NOTE_PRI_DAY, 0);   // the turn's line: the world turn says what changed, or that nothing did
  else game_note_add(g, MSG_TURN_QUIET, 0, 0, NOTE_PRI_DAY, 0);
  game_emit(g, EV_DAY_TURNED, g.days, 0);
}

// An act spends n light. The day's own notes are the loudest line of the press.
export function day_spend(g, lv, n) {
  const before = day_part(g.spent);
  game_light_spend(g, n);
  if (g.spent >= DAY_LIGHT) {
    day_turn(g, lv);
    return;
  }
  const after = day_part(g.spent);
  if (after === before) return;
  game_emit(g, EV_PART, after, g.spent);
  if (after === PART_DUSK) game_note_add(g, MSG_DUSK, day_to_next(g.spent), 0, NOTE_PRI_DAY, 0);
  else if (after === PART_NIGHT) game_note_add(g, MSG_NIGHT, day_to_next(g.spent), 0, NOTE_PRI_DAY, 0);
}

// The day's light as rules: what a count of light spent since dawn means (the part of day, the light a place takes from the clock, how far
// the next change is), and spending it. An act spends its cost through day_spend: crossing into dusk or night says so once, and the 600th
// light ends the day (the night passes, a new day starts at dawn, every picked bush bears again). Writes only through state/; events out:
// EV_PART, EV_DAY_TURNED; its notes join the press's (rules/notes.mjs makes the line): the day's outrank the Call's and a take's.
import {
  DAY_LIGHT, PART_DAWN, PART_MORNING, PART_DUSK, PART_NIGHT, PART_LEN, DAWN_DUSK_UNTIL, LEVEL_CLEAR, LEVEL_NIGHT, LEVEL_DUSK,
} from '../data/day.mjs';
import { EV_PART } from '../data/codes.mjs';
import { game_light_spend, game_emit, game_act } from '../state/game.mjs';
import { weather_act } from './weather.mjs';
import { strike_land_stray } from './strike.mjs';
import { night_dusk, night_fall, night_wake } from './night.mjs';
import { turn_pass } from './turn.mjs';
import { day_part } from '../state/night.mjs';

// How far the clock is from the night (before it starts) or from dawn (at night), as the reference's clockToNext.
export function day_to_next(spent) {
  const night_at = DAY_LIGHT - PART_LEN[PART_NIGHT];
  if (spent < night_at) return night_at - spent;
  return Math.max(0, DAY_LIGHT - spent);
}

// The light level the clock gives a place under the sky: night 5, dusk 6, the first half of the dawn dusk's too (so the night does not jump
// to full day), the rest of the day clear.
export function day_level(spent) {
  const part = day_part(spent);
  if (part === PART_NIGHT) return LEVEL_NIGHT;
  if (part === PART_DUSK) return LEVEL_DUSK;
  if (part === PART_DAWN) return spent < DAWN_DUSK_UNTIL ? LEVEL_DUSK : LEVEL_CLEAR;
  return LEVEL_CLEAR;
}

// An act spends n light. The day's own notes are the loudest line of the press. The 600th light turns the world (rules/turn.mjs); dusk and
// night say so, and on a fed day name her (rules/night.mjs).
// on_map 1: a step of the map or a crossing (the reference's advance('map')), though `lv` is the place he left
export function day_spend(game, lv, light, on_map = 0) {
  const before = day_part(game.spent);
  // the expedition's one action count (the reference's ex.actions++ in advance); the creatures' draws and the weather's read it
  game_act(game);
  game_light_spend(game, light);
  // a stray rolled on the action before lands now, and no rain over him ends the pass's warning (:1748-1752)
  strike_land_stray(game, lv, on_map);
  // the band moves by the light spent and the bank once an action, after the count and before the day turns
  weather_act(game, game.trip.seed, light);
  if (game.spent >= DAY_LIGHT) {
    turn_pass(game, lv);
    return;
  }
  const after = day_part(game.spent);
  if (after === before) return;
  game_emit(game, EV_PART, after, game.spent);
  if (after === PART_DUSK) night_dusk(game, day_to_next(game.spent));
  // the pods of the place he stands in open at the start of morning; a map action leaves the place, and the places open as he comes in
  else if (after === PART_MORNING && !on_map) night_wake(game, lv, 1);
  // a map action has no creatures' turn: the sleepers close at once; in a place the press closes them after it (day_night_close)
  else if (after === PART_NIGHT && on_map) night_fall(game, lv, day_to_next(game.spent));
}

// The close of the sleepers on the action that crossed into night, after the place's creatures have turned (patchTick, then closeSleepers).
// `part_before`: the part of the day before the action. Does nothing unless this action crossed into night without turning the day.
export function day_night_close(game, lv, part_before) {
  if (part_before === PART_NIGHT || game.spent >= DAY_LIGHT || day_part(game.spent) !== PART_NIGHT) return;
  night_fall(game, lv, day_to_next(game.spent));
}

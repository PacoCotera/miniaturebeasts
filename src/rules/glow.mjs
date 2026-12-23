// A named Tuikis's glow (data/habit.mjs HAB_GLOW): the Loika's habit shape (rules/habit.mjs: a tell, then four beats) once a day. She
// stops and lifts her tail; its tip warms to gold, the light grows and sinks back (render/ember.mjs draws it). If a fog bank lies over her
// place it happens there, where she stands; else at dusk, at her burrow. Not in rain, not in a cave, and not while she settles (the settle
// is its own: it pays a Data and leads to her pod; the habit waits). Its bit of her day's record (night.sleep, cleared each day) is set
// when it begins (habit_start), whether it plays to the end or not. The habit's clock is rules/habit.mjs's; this says when it is due.
// Writes only through state/ and rules/habit.mjs.
import {
  HAB_NONE, HAB_GLOW, HAB_DIG, GLOW_IDLE, GLOW_DUSK, GLOW_NAMED, GLOW_DONE, DIG_PART, DIG_DONE,
} from '../data/habit.mjs';
import { SP_TUIKIS } from '../data/species.mjs';
import { GROUND_CAVE, GROUND_ROCK } from '../data/hold.mjs';
import { MAP_W } from '../data/expedition.mjs';
import { HINT_NONE, HINT_BURROW, HINT_FOG, HINT_STONES } from '../data/diet.mjs';
import { game_here } from '../state/game.mjs';
import { game_cr_slide, game_cr_face } from '../state/creature-turn.mjs';
import { cheb } from './cheb.mjs';
import { level_dgap_of } from '../state/level.mjs';
import { weather_rain, weather_in_bank } from '../state/weather.mjs';
import { habit_start, habit_play, habit_at_spot, habit_free } from './habit.mjs';
import { settle_stays } from './settle.mjs';

// Does a fog bank lie over the place she is in now.
function in_fog(game) {
  return weather_in_bank(game.weather, game.acts, game.cell) !== 0 ? 1 : 0;
}

// Is she free for it: named, idle and not settled in, not hiding, today's glow not yet begun (the bits of `ready`), and no rain over her.
function glow_free(game, i, ready) {
  const place = game_here(game);
  if ((ready & (GLOW_IDLE | GLOW_NAMED | GLOW_DONE)) !== (GLOW_IDLE | GLOW_NAMED) || place.cr_hide[i] !== 0) return 0;
  return weather_rain(game.weather, game.cell % MAP_W) || settle_stays(game, i) === 1 ? 0 : 1;
}

// Is her glow due: she is free for it, the place is no cave, and she is in a fog bank, or it is dusk (GLOW_DUSK of `ready`) and she
// stands at her burrow (her place of the dusk, rules/round.mjs).
function glow_due(game, level, i, rt, ready) {
  if (level.ground === GROUND_CAVE || glow_free(game, i, ready) === 0) return 0;
  return in_fog(game) === 1 || ((ready & GLOW_DUSK) !== 0 && habit_at_spot(game, i, rt) === 1) ? 1 : 0;
}

// Her dig (the page of her second habit, data/habit.mjs HAB_DIG): once a day, at midday or in the afternoon (DIG_PART of
// `ready`), not in rain, a
// named Tuikis that stands at her stones and within a tile of her spot (rules/stand.mjs dig_spots_make: the level's gap of her place in the
// list) steps onto it, turns to her rocks and tells. Not in a cave, not on any ground but rock, not while she settles. Its bit of her day's
// record is set as it begins (rules/habit.mjs habit_start).
function dig_free(game, i, ready) {
  const place = game_here(game);
  if ((ready & (GLOW_IDLE | GLOW_NAMED | DIG_PART | DIG_DONE)) !== (GLOW_IDLE | GLOW_NAMED | DIG_PART) || place.cr_hide[i] !== 0) return 0;
  return weather_rain(game.weather, game.cell % MAP_W) || settle_stays(game, i) === 1 ? 0 : 1;
}

// Does another creature of the place, or he, stand on tile (x, y).
function dig_taken(game, i, x, y) {
  const place = game_here(game);
  if (game.x === x && game.y === y) return 1;
  for (let k = 0; k < place.cr_n; k++) if (k !== i && place.cr_x[k] === x && place.cr_y[k] === y) return 1;
  return 0;
}

// The place in the level's gap list of the gap she digs at when her dig is due, else -1.
function dig_due(game, level, i, rt, ready) {
  const place = game_here(game);
  const k = level.ground === GROUND_ROCK ? level_dgap_of(level, i) : -1;
  if (k < 0 || dig_free(game, i, ready) === 0 || habit_free(game, i) === 0 || habit_at_spot(game, i, rt) === 0) return -1;
  const x = level.dgap_x[k], y = level.dgap_y[k];
  return cheb(place.cr_x[i], place.cr_y[i], x, y) <= 1 && dig_taken(game, i, x, y) === 0 ? k : -1;
}

// Starts her dig when it is due: she steps onto her spot, turns to her rocks and her tell begins. Returns 1 when it began.
function dig_start(game, level, i, rt, ready) {
  const k = dig_due(game, level, i, rt, ready);
  if (k < 0) return 0;
  game_cr_slide(game, i, level.dgap_x[k], level.dgap_y[k], level.dgap_face[k]);
  game_cr_face(game, i, level.dgap_face[k]);
  habit_start(game, level, i, HAB_DIG);
  return 1;
}

// One action of a Tuikis's habits: starts the glow when it is due (she stops, her tell), else her dig when that is due, plays the one that
// plays once started. `ready` says what the action
// found (GLOW_*). Returns 1 when her habit has the action, 0 when she has none to play (or it has just ended).
export function glow_tick(game, level, i, rt, ready) {
  const place = game_here(game);
  if (place.cr_hab[i] === HAB_NONE) {
    if (glow_due(game, level, i, rt, ready) === 0 || habit_free(game, i) === 0) return dig_start(game, level, i, rt, ready);   // her dig, if due
    habit_start(game, level, i, HAB_GLOW);
    return 1;
  }
  return habit_play(game, level, i);
}

// The hint under a Tuikis while her habit plays (data/diet.mjs): where she does it, in the fog or at her burrow for her glow, among the
// stones for her dig; else none.
export function glow_hint(game, i) {
  const place = game_here(game);
  if (place.cr_sp[i] === SP_TUIKIS && place.cr_hab[i] === HAB_DIG) return HINT_STONES;
  if (place.cr_sp[i] !== SP_TUIKIS || place.cr_hab[i] !== HAB_GLOW) return HINT_NONE;
  return in_fog(game) === 1 ? HINT_FOG : HINT_BURROW;
}

// A named Tuikis's glow (data/habit.mjs HAB_GLOW): the Loika's habit shape (rules/habit.mjs: a tell, then four beats) once a day. She
// stops and lifts her tail; its tip warms to gold, the light grows and sinks back (render/ember.mjs draws it). If a fog bank lies over her
// place it happens there, where she stands; else at dusk, at her burrow. Not in rain, not in a cave, and not while she settles (the settle
// is its own: it pays a Data and leads to her pod; the habit waits). Its bit of her day's record (night.sleep, cleared each day) is set
// when it begins (habit_start), whether it plays to the end or not. The habit's clock is rules/habit.mjs's; this says when it is due.
// Writes only through state/ and rules/habit.mjs.
import { HAB_NONE, HAB_GLOW, GLOW_IDLE, GLOW_DUSK, GLOW_NAMED, GLOW_DONE } from '../data/habit.mjs';
import { SP_TUIKIS } from '../data/species.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import { MAP_W } from '../data/expedition.mjs';
import { HINT_NONE, HINT_BURROW, HINT_FOG } from '../data/diet.mjs';
import { game_here } from '../state/game.mjs';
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

// One action of a Tuikis's glow: starts it when it is due (she stops, her tell), plays it once started. `ready` says what the action
// found (GLOW_*). Returns 1 when her habit has the action, 0 when she has none to play (or it has just ended).
export function glow_tick(game, level, i, rt, ready) {
  const place = game_here(game);
  if (place.cr_hab[i] === HAB_NONE) {
    if (glow_due(game, level, i, rt, ready) === 0 || habit_free(game, i) === 0) return 0;
    habit_start(game, level, i, HAB_GLOW);
    return 1;
  }
  return habit_play(game, level, i);
}

// The hint under a Tuikis while her glow plays (data/diet.mjs): where she does it, in the fog or at her burrow; else none.
export function glow_hint(game, i) {
  const place = game_here(game);
  if (place.cr_sp[i] !== SP_TUIKIS || place.cr_hab[i] !== HAB_GLOW) return HINT_NONE;
  return in_fog(game) === 1 ? HINT_FOG : HINT_BURROW;
}

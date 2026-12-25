// An Untuva's habits: her nap (below) and her trundling habit (data/habit.mjs HAB_TRUNDLE). The trundle has the Loika's habit shape
// (rules/habit.mjs: a tell, then four beats) before each walk of her round. When her set-out moment for a stop comes and she is not at
// the bush yet, she stops where she is and her nose lifts for her tell; then she turns to her bush (beat 1) and takes her first steps
// toward it (beats 2 to 4, at the pace of her walk), and her walk goes on. Each stop has one: its bit of her day's record (night.sleep,
// cleared each day) is set when it begins, whether it plays to the end or not. The walk and the turn of a beat are rules/creatures.mjs's
// (creature_trundle); this is the habit's clock.
// Writes only through state/ and rules/habit.mjs.
import {
  HAB_NONE, HAB_TRUNDLE, HAB_NAP, ROW_NAP, TRUNDLE_STOP_BIT, BEATS, habit_row, HAB_PLANT, HAB_LUMBER, PLANT_DAY_BIT, LUMBER_DAY_BIT,
} from '../data/habit.mjs';
import { NAP_DAY_BIT } from '../data/nap.mjs';
import { game_here } from '../state/game.mjs';
import { night_sleep_of, night_sleep_set, night_is_named } from '../state/night.mjs';
import { habit_start, habit_play, habit_free, habit_is_lost } from './habit.mjs';
import { moment_nap_slept, moment_nap_round, moment_nap_round_put } from './moment.mjs';

export const TRUNDLE_NOT = -2;    // her habit has not this action
export const TRUNDLE_TELL = -1;   // her habit has it, and it is a beat of no walk: the habit starts, or she tells

// One action of an Untuva's habit. `stop` is the stop of her round now (0 morning, 1 midday, 2 afternoon); `due` is 1 when a trundle may
// start now (she is idle, her set-out moment has come and she is not at her bush). Returns TRUNDLE_NOT when she has no habit to play,
// TRUNDLE_TELL while it starts or she tells, and the beat (0 to 3) she plays now, which the caller turns and walks her through.
export function trundle_tick(game, level, i, stop, due) {
  const place = game_here(game);
  if (place.cr_hab[i] === HAB_NONE) {
    const id = place.cr_id[i];
    if (due === 0 || (night_sleep_of(game.night, id) & TRUNDLE_STOP_BIT[stop]) !== 0 || habit_free(game, i) === 0) return TRUNDLE_NOT;
    night_sleep_set(game.night, id, night_sleep_of(game.night, id) | TRUNDLE_STOP_BIT[stop]);
    habit_start(game, level, i, HAB_TRUNDLE);
    return TRUNDLE_TELL;
  }
  if (place.cr_hab[i] === HAB_NAP) return nap_play(game, level, i);
  return trundle_play(game, level, i);
}

// One action of a habit whose beats walk or turn her (an Untuva's trundle, an Azkon's lumbering): TRUNDLE_NOT when it ended or was lost,
// TRUNDLE_TELL while she tells, else the beat (0 to 3) she plays now, which the caller turns and walks her through.
export function trundle_play(game, level, i) {
  const place = game_here(game);
  const beat = place.cr_hab_n[i] + 1 - place.cr_hab_tell[i];   // the beat habit_play is about to play (negative while she tells)
  if (habit_play(game, level, i) === 0) return TRUNDLE_NOT;
  return beat >= 0 ? beat : TRUNDLE_TELL;
}

// A named Untuva's nap (data/habit.mjs HAB_NAP): once a day, as her meal ends, she stops eating and her head sinks (the tell), then four
// beats lie her down, and after the fourth she is her pod as a nap is (rules/moment.mjs). `round` is moment_nap_start's: 1 for the nap
// that ends her round, kept in her round's record (ROUND_NAPPING) over the beats. Returns 1 when it began, 0 when she naps as an unnamed
// one does: she is not named, today's is spent or another scene plays (her day is then unspent).
export function nap_habit_start(game, level, i, round) {
  const place = game_here(game);
  const id = place.cr_id[i];
  const record = night_sleep_of(game.night, id);
  if (habit_row(place.cr_sp[i], HAB_NAP) !== ROW_NAP || night_is_named(game.night, id) === 0) return 0;
  if ((record & NAP_DAY_BIT) !== 0 || habit_free(game, i) === 0) return 0;
  night_sleep_set(game.night, id, record | NAP_DAY_BIT);
  moment_nap_round_put(game, i, round);
  habit_start(game, level, i, HAB_NAP);
  return 1;
}

// One action of her nap: it plays, and when its fourth beat has played she lies as her round's nap says. A lost one (habit_is_lost) is no
// nap and no pod. Her beats walk and turn her nowhere: the caller's TRUNDLE_TELL.
function nap_play(game, level, i) {
  const place = game_here(game);
  const done = place.cr_hab_n[i] + 1 - place.cr_hab_tell[i] >= BEATS && habit_is_lost(game, level, i) === 0;
  if (habit_play(game, level, i) === 1) return TRUNDLE_TELL;
  if (done) {
    moment_nap_slept(game, level, i, moment_nap_round(game, place.cr_id[i]));
    return TRUNDLE_TELL;
  }
  moment_nap_round_put(game, i, 0);
  return TRUNDLE_NOT;
}

// An Azkon's two noted habits (data/habit.mjs HAB_PLANT, HAB_LUMBER), once a day each: the bit of her day's record (night.sleep) is set
// when one begins, whether it plays to the end or not. Standing firm: the first time a named Azkon is planted, in rain or because he came
// close or a strike fell, she sets her feet wide, her head goes down and she does not move; nothing loses it (rules/habit.mjs).
// Lumbering to the next fruit: the first time each morning she sets out for a bush she is not beside, she lifts her head toward it and
// goes; rules/creatures.mjs walks her as it does the trundle (trundle_play) and it is lost as the trundle is. Each returns 1 when it began:
// she is named, today's has not begun and no other scene plays. The caller says she is planted (ST_WATCH, ST_HUDDLE) or idle.
function azkon_begin(game, level, i, hab, bit) {
  const id = game_here(game).cr_id[i];
  const record = night_sleep_of(game.night, id);
  if (night_is_named(game.night, id) === 0 || (record & bit) !== 0 || habit_free(game, i) === 0) return 0;
  night_sleep_set(game.night, id, record | bit);
  habit_start(game, level, i, hab);
  return 1;
}

export const plant_start = (game, level, i) => azkon_begin(game, level, i, HAB_PLANT, PLANT_DAY_BIT);
export const lumber_start = (game, level, i) => azkon_begin(game, level, i, HAB_LUMBER, LUMBER_DAY_BIT);

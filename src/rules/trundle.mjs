// An Untuva's trundling habit (data/habit.mjs HAB_TRUNDLE): the Loika's habit shape (rules/habit.mjs: a tell, then four beats) before each
// walk of her round. When her set-out moment for a stop comes and she is not at the bush yet, she stops where she is and her nose lifts for
// her tell; then she turns to her bush (beat 1) and takes her first steps toward it (beats 2 to 4, at the pace of her walk), and her walk
// goes on. Each stop has one: its bit of her day's record (night.sleep, cleared each day) is set when it begins, whether it plays to the
// end or not. The walk and the turn of a beat are rules/creatures.mjs's (creature_trundle); this is the habit's clock.
// Writes only through state/ and rules/habit.mjs.
import { HAB_NONE, HAB_TRUNDLE, TRUNDLE_STOP_BIT } from '../data/habit.mjs';
import { game_here } from '../state/game.mjs';
import { night_sleep_of, night_sleep_set } from '../state/night.mjs';
import { habit_start, habit_play, habit_free } from './habit.mjs';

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
  const beat = place.cr_hab_n[i] + 1 - place.cr_hab_tell[i];   // the beat habit_play is about to play (negative while she tells)
  if (habit_play(game, level, i) === 0) return TRUNDLE_NOT;
  return beat >= 0 ? beat : TRUNDLE_TELL;
}

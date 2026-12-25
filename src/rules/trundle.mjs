// An Untuva's habits: her nap (below) and her trundling habit (data/habit.mjs HAB_TRUNDLE). The trundle has the Loika's habit shape
// (rules/habit.mjs: a tell, then four beats) before each walk of her round. When her set-out moment for a stop comes and she is not at
// the bush yet, she stops where she is and her nose lifts for her tell; then she turns to her bush (beat 1) and takes her first steps
// toward it (beats 2 to 4, at the pace of her walk), and her walk goes on. Each stop has one: its bit of her day's record (night.sleep,
// cleared each day) is set when it begins, whether it plays to the end or not. The walk and the turn of a beat are rules/creatures.mjs's
// (creature_trundle); this is the habit's clock.
// Writes only through state/ and rules/habit.mjs.
import { HAB_NONE, HAB_TRUNDLE, HAB_NAP, ROW_NAP, TRUNDLE_STOP_BIT, NAP_DAY_BIT, BEATS, habit_row } from '../data/habit.mjs';
import { ROUND_NAPPING } from '../data/round.mjs';
import { game_here } from '../state/game.mjs';
import { night_sleep_of, night_sleep_set, night_round_of, night_round_set, night_is_named } from '../state/night.mjs';
import { habit_start, habit_play, habit_free, habit_is_lost } from './habit.mjs';
import { moment_nap_slept } from './moment.mjs';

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
  const rounds = night_round_of(game.night, id) & ~ROUND_NAPPING;
  night_round_set(game.night, id, round === 1 ? rounds | ROUND_NAPPING : rounds);
  habit_start(game, level, i, HAB_NAP);
  return 1;
}

// One action of her nap: it plays, and when its fourth beat has played she lies as her round's nap says. A lost one (habit_is_lost) is no
// nap and no pod. Her beats walk and turn her nowhere: the caller's TRUNDLE_TELL.
function nap_play(game, level, i) {
  const place = game_here(game);
  const id = place.cr_id[i];
  const done = place.cr_hab_n[i] + 1 - place.cr_hab_tell[i] >= BEATS && habit_is_lost(game, level, i) === 0;
  if (habit_play(game, level, i) === 1) return TRUNDLE_TELL;
  const round = (night_round_of(game.night, id) & ROUND_NAPPING) !== 0 ? 1 : 0;
  if (done) {
    moment_nap_slept(game, level, i, round);
    return TRUNDLE_TELL;
  }
  night_round_set(game.night, id, night_round_of(game.night, id) & ~ROUND_NAPPING);
  return TRUNDLE_NOT;
}

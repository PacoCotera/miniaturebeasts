// An Untuva's trundling habit (data/habit.mjs HAB_TRUNDLE): the Loika's habit shape (rules/habit.mjs: a tell, then four beats) before each
// walk of her round. When her set-out moment for a stop comes (rules/creatures.mjs round_target) and she is not at the bush yet, she
// stops where she is and her nose lifts for her tell; then she turns to her bush (beat 1) and takes her first steps toward it (beats 2 to
// 4, at the pace of her walk), and her walk goes on. Each stop has one: its bit of her day's record (night.sleep, cleared each day) is
// set when it begins, whether it plays to the end or not. Writes only through state/ and rules/habit.mjs.
import { HAB_NONE, HAB_TRUNDLE, BEATS, TRUNDLE_STOP_BIT } from '../data/habit.mjs';
import { RT_MORNING, ST_IDLE } from '../data/creatures.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import { game_here } from '../state/game.mjs';
import { night_sleep_of, night_sleep_set } from '../state/night.mjs';
import { game_cr_face } from '../state/creature-turn.mjs';
import { habit_start, habit_play } from './habit.mjs';
import { round_beside } from './round.mjs';
import { round_target, round_walk } from './creatures.mjs';

// The level's slot of the bush she sets out for with a trundle due now (idle, her set-out moment come, not at the bush, this stop's
// trundle not begun), else -1.
function trundle_due(game, level, i, rt) {
  const place = game_here(game);
  if (place.cr_st[i] !== ST_IDLE || level.ground === GROUND_CAVE) return -1;
  const bush = round_target(game, level, i, rt);
  if (bush < 0 || round_beside(game, level, i, bush) === 1) return -1;
  return (night_sleep_of(game.night, place.cr_id[i]) & TRUNDLE_STOP_BIT[rt - RT_MORNING]) === 0 ? bush : -1;
}

// One beat of the habit: the first turns her to her bush, the others walk her toward it as her round does.
function trundle_beat(game, level, i, rt, beat) {
  const place = game_here(game);
  const bush = round_target(game, level, i, rt);
  if (bush < 0) return;
  if (beat === 0) {
    if (level.feat_x[bush] !== place.cr_x[i]) game_cr_face(game, i, Math.sign(level.feat_x[bush] - place.cr_x[i]));
    return;
  }
  round_walk(game, level, i, bush);
}

// The action of an Untuva whose round has a stop: 1 when her habit has it (it starts now, or one more action of it plays), 0 when she
// has none to play.
export function trundle_tick(game, level, i, rt) {
  const place = game_here(game);
  if (place.cr_hab[i] === HAB_NONE) {
    if (trundle_due(game, level, i, rt) < 0) return 0;
    const id = place.cr_id[i];
    night_sleep_set(game.night, id, night_sleep_of(game.night, id) | TRUNDLE_STOP_BIT[rt - RT_MORNING]);
    habit_start(game, level, i, HAB_TRUNDLE);
    return 1;
  }
  const beat = place.cr_hab_n[i] + 1 - place.cr_hab_tell[i];   // the beat habit_play is about to play (negative while she tells)
  if (habit_play(game, level, i) === 0) return 0;
  if (beat >= 0 && beat < BEATS) trundle_beat(game, level, i, rt, beat);
  return 1;
}

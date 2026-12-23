// A named Wickle's gaze (data/habit.mjs HAB_GAZE): the Loika's habit shape (rules/habit.mjs: a tell, then four beats) once a day. At dusk,
// at the edge of her grass, in clear air, her plume goes still and she looks up for as long as it takes. Its bit of her day's record
// (night.sleep, cleared each day) is set when it begins, whether it plays to the end or not. The habit's clock is rules/habit.mjs's; this
// says when it is due, and what the watch gives her: her pod. THE BOND (hers alone): he stays within GAZE_NEAR tiles of her in clear
// sight, does not step from the tell to the last beat, and she is not stirred; then she is one of the day's bonded and closes into her
// pod at her grass that night (rules/night.mjs). A watch broken by one step, one tile too far, a lost sight or a stir marks her record
// (GAZE_BROKEN_BIT) and bonds nothing; the gaze itself plays on. A settle alone bonds nothing (rules/moment.mjs).
// Writes only through state/ and rules/habit.mjs.
import { HAB_NONE, HAB_GAZE, GAZE_DAY_BIT, GAZE_BROKEN_BIT, GAZE_NEAR, BEATS } from '../data/habit.mjs';
import { ST_IDLE, RT_DUSK } from '../data/creatures.mjs';
import { game_here } from '../state/game.mjs';
import { night_has_page, night_sleep_of, night_sleep_set, night_fed_add } from '../state/night.mjs';
import { habit_start, habit_play, habit_at_spot, habit_ease, habit_is_lost } from './habit.mjs';
import { settle_stays } from './settle.mjs';
import { sight_reaches } from './sight.mjs';
import { cheb } from './cheb.mjs';

// Is her gaze due: dusk, she named and idle and standing at her edge, no gaze begun today, no rain, no fog and she not settled.
function gaze_due(game, i, rt, world) {
  const place = game_here(game);
  const id = place.cr_id[i];
  if (rt !== RT_DUSK || place.cr_st[i] !== ST_IDLE || place.cr_hide[i] !== 0 || night_has_page(game.night, id) === 0) return 0;
  if ((night_sleep_of(game.night, id) & GAZE_DAY_BIT) !== 0 || world.raining !== 0 || world.fog !== 0) return 0;
  return settle_stays(game, i) === 0 && habit_at_spot(game, i, rt) === 1 ? 1 : 0;
}

// The watch of this action: marks her record when he stepped, is more than GAZE_NEAR tiles off or out of her sight, or she is stirred.
function gaze_watch(game, i, world) {
  const place = game_here(game);
  const near = cheb(place.cr_x[i], place.cr_y[i], game.x, game.y) <= GAZE_NEAR && sight_reaches(game, place.cr_x[i], place.cr_y[i]) === 1;
  if (world.moved === 0 && near && habit_ease(game, i) === 0) return;
  night_sleep_set(game.night, place.cr_id[i], night_sleep_of(game.night, place.cr_id[i]) | GAZE_BROKEN_BIT);
}

// Is the action that plays now her last (the fourth beat is played and the gaze ends) and not lost.
function gaze_last(game, level, i) {
  const place = game_here(game);
  return place.cr_hab_n[i] + 1 - place.cr_hab_tell[i] >= BEATS && habit_is_lost(game, level, i) === 0 ? 1 : 0;
}

// One action of a Wickle's gaze: it starts when it is due (her tell), plays once started, and a whole watch bonds her. Returns 1 when her
// habit has the action, 0 when she has none to play (or it has just ended).
export function gaze_tick(game, level, i, rt, world) {
  const place = game_here(game);
  const id = place.cr_id[i];
  if (place.cr_hab[i] === HAB_NONE) {
    if (gaze_due(game, i, rt, world) === 0) return 0;
    night_sleep_set(game.night, id, night_sleep_of(game.night, id) | GAZE_DAY_BIT);
    habit_start(game, level, i, HAB_GAZE);
    gaze_watch(game, i, world);
    return 1;
  }
  gaze_watch(game, i, world);
  const last = gaze_last(game, level, i);
  const has = habit_play(game, level, i);
  if (last === 1 && (night_sleep_of(game.night, id) & GAZE_BROKEN_BIT) === 0) night_fed_add(game.night, id);   // her pod tonight
  return has;
}

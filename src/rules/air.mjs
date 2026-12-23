// A Tuliko's airing of her scales (data/habit.mjs HAB_AIR, her habit row ROW_AIR): wet from the rain, she waits under cover; when the rain
// has stopped or lulls over her column she steps out to the nearest open tile (the tell), lifts her scales one row after another until
// every one is up, holds them, and lets them settle (four beats), and she is dry. It replaces the one-action shake the kinds that air
// took (rules/shelter.mjs). Due each time she is wet and named, with no other scene of the place playing; it pays no Data of its own.
// Rain coming back over her column loses the airing: she is out in it, wet, and runs for cover again.
// THE BOND (hers alone): he stays within GAZE_NEAR tiles in clear sight, does not walk from the tell to the last beat, and she is not
// stirred; then she is one of the day's bonded and closes into her pod that night (rules/night.mjs). A step, a lost sight, a stir or a far
// stand marks her record (AIR_BROKEN_BIT of night.sleep): no bond, the airing plays on.
// Writes only through state/ and rules/night.mjs (game_cr_wet, night_scene_*, shelter_step_out and what habit.mjs writes).
import { HAB_NONE, HAB_AIR, BEATS, GAZE_NEAR, AIR_BROKEN_BIT } from '../data/habit.mjs';
import { MAP_W } from '../data/expedition.mjs';
import { game_here } from '../state/game.mjs';
import { night_scene_named, night_scene_mark, night_scene_bond } from './night.mjs';
import { weather_rain } from '../state/weather.mjs';
import { game_cr_wet } from '../state/creature-turn.mjs';
import { cheb } from './cheb.mjs';
import { sight_reaches } from './sight.mjs';
import { shelter_step_out } from './shelter.mjs';
import { habit_start, habit_play, habit_free, habit_ease, habit_lose, habit_may_start } from './habit.mjs';

// Is her airing due: she is wet (she was out in the rain) and named, it does not rain over her column (the rain has stopped, or lulls),
// she may start a habit, and no other scene of the place plays.
function air_due(game, i, world) {
  const place = game_here(game);
  if (world.raining === 1 || place.cr_wet[i] === 0 || night_scene_named(game, place.cr_id[i]) === 0) return 0;
  return habit_may_start(game, i) === 1 && habit_free(game, i) === 1 ? 1 : 0;
}

// The watch of this action: marks her record when he stepped, is more than GAZE_NEAR tiles off or out of her sight, or she is stirred.
function air_watch(game, i, world) {
  const place = game_here(game);
  const near = cheb(place.cr_x[i], place.cr_y[i], game.x, game.y) <= GAZE_NEAR && sight_reaches(game, place.cr_x[i], place.cr_y[i]) === 1;
  if (world.moved === 0 && near && habit_ease(game, i) === 0) return;
  night_scene_mark(game, place.cr_id[i], AIR_BROKEN_BIT, 1);
}

// The airing starts when it is due: her tell, which says she steps out. Returns 1 when it began.
function air_begin(game, level, i, world) {
  const id = game_here(game).cr_id[i];
  if (air_due(game, i, world) === 0) return 0;
  night_scene_mark(game, id, AIR_BROKEN_BIT, 0);
  habit_start(game, level, i, HAB_AIR);
  air_watch(game, i, world);
  return 1;
}

// The end of an action of the airing: her pod is his when it showed her last line to a watch nothing broke, and that line dries her (so
// does the habit ending some other way, as a stir).
function air_end(game, i, has, shown) {
  const id = game_here(game).cr_id[i];
  if (shown) night_scene_bond(game, id, AIR_BROKEN_BIT);
  if (has === 0 || shown) game_cr_wet(game, i, 0);
}

// One action of an airing that plays: she steps out to open ground while the tell lasts (its count held), then the beats play.
function air_play(game, level, i, world) {
  const place = game_here(game);
  const next_beat = () => place.cr_hab_n[i] + 1 - place.cr_hab_tell[i];   // the beat this action would play (0 or less: the tell)
  if (next_beat() < BEATS) air_watch(game, i, world);   // once he has seen it all, a press may be anything
  if (next_beat() <= 0 && shelter_step_out(game, level, i) === 1) return 1;
  const has = habit_play(game, level, i);
  air_end(game, i, has, has === 1 && next_beat() >= BEATS);   // the press that shows her last line
  return has;
}

// One action of a Tuliko's airing: it starts when it is due, plays once started, and a whole watch bonds her. Rain over her column
// loses it. Returns 1 when her habit has the action, 0 when she has none to play (or it has just ended).
export function air_tick(game, level, i, world) {
  if (game_here(game).cr_hab[i] === HAB_NONE) return air_begin(game, level, i, world);
  if (weather_rain(game.weather, game.cell % MAP_W)) {
    habit_lose(game, i);
    return 0;
  }
  return air_play(game, level, i, world);
}

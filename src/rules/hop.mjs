// A Tuliko's hop down a slope (data/habit.mjs HAB_HOP, her habit row ROW_HOP): by day, when her round brings her to her edge and the edge
// is the lip of a drop, with no rain over her column, once a day, she stops and looks down (her tell), leans out, hops down (her second
// beat takes her to the foot: rules/drop.mjs), lands and walks on. It gives no bond and no pod. If the foot is taken when she should hop
// she waits at the lip (her tell lengthens by one each action), and after HOP_WAITS actions she walks on, the habit over. A drop a Rupar
// has dug through, or one whose lip she no longer stands on, she walks on from too. Rain over her column loses it, and a fright
// (rules/notice.mjs habit_startled) takes her down the drop at once (rules/flight.mjs). Her day's record (night.sleep) holds HOP_DAY_BIT
// from when it begins.
// Writes only through state/ and what habit.mjs writes.
import { HAB_NONE, HAB_HOP, DAY_LOST } from '../data/habit.mjs';
import { HOP_DAY_BIT, HOP_DROP_BEAT, HOP_WAITS } from '../data/creature-tuliko.mjs';
import { MAP_W } from '../data/expedition.mjs';
import { game_here } from '../state/game.mjs';
import { game_cr_hab_hold } from '../state/creature-routine.mjs';
import { weather_rain } from '../state/weather.mjs';
import { night_scene_named, night_scene_marked, night_scene_mark } from './night.mjs';
import { drop_here, drop_foot_free, drop_go } from './drop.mjs';
import { habit_tell, habit_start, habit_play, habit_free, habit_lose, habit_may_start, habit_at_spot, habit_end } from './habit.mjs';

const raining = (game) => Number(weather_rain(game.weather, game.cell % MAP_W));

// Is her hop due: `ready` (by day, and she is idle), dry and not wet, named, on the lip of a drop at her edge, her hop not begun today,
// she may start a habit and no other scene of the place plays.
function hop_due(game, level, i, rt, ready) {
  const place = game_here(game), id = place.cr_id[i];
  if (ready === 0 || place.cr_wet[i] !== 0 || raining(game) === 1 || night_scene_named(game, id) === 0) return 0;
  if (night_scene_marked(game, id, HOP_DAY_BIT) === 1 || drop_here(game, level, i) === 0 || habit_at_spot(game, i, rt) === 0) return 0;
  return habit_may_start(game, i) === 1 && habit_free(game, i) === 1 ? 1 : 0;
}

// One action of a hop that plays: at the moment of the drop she needs her lip whole and her foot free; a taken foot holds her (a wait
// lengthens her tell), and the third wait is the last: she walks on. The beat that takes her down moves her after it is said.
function hop_play(game, level, i) {
  const place = game_here(game), x = place.cr_x[i], y = place.cr_y[i];
  if (place.cr_hab_n[i] + 1 - place.cr_hab_tell[i] !== HOP_DROP_BEAT) return habit_play(game, level, i);
  const whole = drop_here(game, level, i) === 1, free = whole && drop_foot_free(game, level, i, x, y) === 1;
  if (free) {
    const has = habit_play(game, level, i);
    if (has === 1) drop_go(game, i, x, y, 0);
    return has;
  }
  if (whole && place.cr_hab_tell[i] - habit_tell(place.cr_wary[i], place.cr_drive[i]) < HOP_WAITS) {
    game_cr_hab_hold(game, i);
    return 1;
  }
  habit_end(game, i, DAY_LOST);
  return 0;
}

// One action of a Tuliko's hop (`ready`: by day and idle): it starts when it is due (her tell) and plays once started. Returns 1 when
// her habit has the action, 0 when she has none to play (or it has just ended).
export function hop_tick(game, level, i, rt, ready) {
  const place = game_here(game);
  if (place.cr_hab[i] !== HAB_NONE) {
    if (raining(game) === 0) return hop_play(game, level, i);
    habit_lose(game, i);
    return 0;
  }
  if (hop_due(game, level, i, rt, ready) === 0) return 0;
  night_scene_mark(game, place.cr_id[i], HOP_DAY_BIT, 1);
  habit_start(game, level, i, HAB_HOP);
  return 1;
}

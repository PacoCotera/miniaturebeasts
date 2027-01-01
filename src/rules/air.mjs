// A Tuliko's airing of her scales (data/habit.mjs HAB_AIR, her habit row ROW_AIR): wet from the rain, she waits under cover; when the rain
// has stopped or lulls over her column, by day and before his eyes, she steps out to the nearest open tile (the tell), lifts her scales
// one row after another until every one is up, holds them, and lets them settle (four beats), and she is dry, and so is every other wet
// Tuliko of the place (one airing for one end of the rain; a lost one dries nobody). At dusk or night none begins: a wet one out of the
// rain is dry at once. It replaces the one-action shake the kinds that air took (rules/shelter.mjs). Due each time she is wet and named,
// with no other scene of the place playing; it pays no Data of its own.
// Rain coming back over her column loses the airing: she is out in it, wet, and runs for cover again.
// THE BOND (hers alone): he stays within GAZE_NEAR tiles in clear sight from her first beat to her last, does not walk from her first
// beat to the last (his steps from the tell on, up to and with the press of her first beat, are free: the tell says "walk nearer"), and
// she is not stirred; then she is one of the day's bonded and closes into her pod that night (rules/night.mjs). A step after the first
// beat, a lost sight or a far stand while the beats play, or a stir marks her record (AIR_BROKEN_BIT of night.sleep): no bond, the
// airing plays on.
// Writes only through state/ and rules/night.mjs (game_cr_wet, night_scene_*, shelter_step_out and what habit.mjs writes).
// HER HOP down a slope is in this file too (hop_tick, below): her second habit, which moves her down a drop (rules/drop.mjs).
import { HAB_NONE, HAB_AIR, HAB_HOP, ROW_AIR, ROW_HOP, DAY_LOST, BEATS, GAZE_NEAR, habit_row } from '../data/habit.mjs';
import { AIR_BROKEN_BIT, HOP_DAY_BIT, HOP_DROP_BEAT, HOP_STEP_BEAT, HOP_WAITS } from '../data/creature-tuliko.mjs';
import { MAP_W } from '../data/expedition.mjs';
import { game_here } from '../state/game.mjs';
import { night_scene_named, night_scene_marked, night_scene_mark, night_scene_bond } from './night.mjs';
import { weather_rain } from '../state/weather.mjs';
import { game_cr_wet } from '../state/creature-turn.mjs';
import { game_cr_hab_hold } from '../state/creature-routine.mjs';
import { cheb } from './cheb.mjs';
import { sight_reaches, sight_on_screen } from './sight.mjs';
import { shelter_step_out } from './shelter.mjs';
import { drop_lip, drop_foot_free, drop_go, drop_step } from './drop.mjs';
import {
  habit_tell, habit_start, habit_play, habit_free, habit_ease, habit_lose, habit_may_start, habit_at_spot, habit_end,
} from './habit.mjs';

// Is she before his eyes: not hiding, in clear sight and in the picture.
function air_seen(game, i) {
  const place = game_here(game);
  if (place.cr_hide[i] !== 0) return 0;
  return sight_reaches(game, place.cr_x[i], place.cr_y[i]) & sight_on_screen(game, place.cr_x[i], place.cr_y[i]);
}

// Is her airing due: she is wet (she was out in the rain) and named, it does not rain over her column (the rain has stopped, or
// lulls), she is before his eyes (in clear sight and in the picture), she may start a habit, and no other scene of the place plays.
function air_due(game, i, world) {
  const place = game_here(game);
  if (world.raining === 1 || place.cr_wet[i] === 0 || night_scene_named(game, place.cr_id[i]) === 0) return 0;
  if (air_seen(game, i) === 0) return 0;
  return habit_may_start(game, i) === 1 && habit_free(game, i) === 1 ? 1 : 0;
}

// Is he within GAZE_NEAR tiles of her, in clear sight from her.
function air_near(game, i) {
  const place = game_here(game);
  return cheb(place.cr_x[i], place.cr_y[i], game.x, game.y) <= GAZE_NEAR && sight_reaches(game, place.cr_x[i], place.cr_y[i]) === 1;
}

// Does the watch hold at this beat (below 0: her tell and her steps out; at her first beat he need not stand still; after it he must).
function air_steady(beat, near, world) {
  return beat < 0 || (near && (beat === 0 || world.moved === 0));
}

// The watch of this action (`beat` is the beat it plays: below 0 for her tell and her steps out of the cover): marks her record when she
// is stirred, or from her first beat on when he is more than GAZE_NEAR tiles off or out of her sight, or after the press of her first
// beat when he stepped. Before that his steps and his place are free: the tell told him to walk nearer.
function air_watch(game, i, world, beat) {
  const place = game_here(game);
  const steady = air_steady(beat, air_near(game, i), world);
  if (steady && habit_ease(game, i) === 0) return;
  night_scene_mark(game, place.cr_id[i], AIR_BROKEN_BIT, 1);
}

// The airing starts when it is due: her tell, which says the rain has stopped and she is wet. Returns 1 when it began.
function air_begin(game, level, i, world, by_day) {
  const id = game_here(game).cr_id[i];
  // from dusk a wet one out of the rain is dry at once
  if (world.raining === 0 && by_day === 0) game_cr_wet(game, i, 0);
  if (air_due(game, i, world) === 0) return 0;
  night_scene_mark(game, id, AIR_BROKEN_BIT, 0);
  habit_start(game, level, i, HAB_AIR);
  air_watch(game, i, world, -1);
  return 1;
}

// One airing is the place's one end of the rain: each wet one of her kind there is dry with the last beat, with no scene of her own.
function air_none_wet(game, i) {
  const place = game_here(game);
  for (let j = 0; j < place.cr_n; j++) if (place.cr_sp[j] === place.cr_sp[i] && place.cr_wet[j] !== 0) game_cr_wet(game, j, 0);
}

// The end of an action of the airing: her pod is his when it showed her last line to a watch nothing broke, and that line dries her and
// every other wet Tuliko of the place. A lost airing dries nobody.
function air_end(game, i, shown) {
  if (!shown) return;
  night_scene_bond(game, game_here(game).cr_id[i], AIR_BROKEN_BIT);
  air_none_wet(game, i);
}

// One beat of the airing plays (`next_beat` is read after it played): the press that shows her last line ends it.
function air_beat(game, level, i, next_beat) {
  const has = habit_play(game, level, i);
  air_end(game, i, has === 1 && next_beat() >= BEATS);
  return has;
}

// One action of an airing that plays: she steps out to open ground while the tell lasts (its count held), then the beats play.
function air_play(game, level, i, world) {
  const place = game_here(game);
  const next_beat = () => place.cr_hab_n[i] + 1 - place.cr_hab_tell[i];   // the beat this action would play, from 0 (below 0: the tell)
  const out = next_beat() <= 0 && shelter_step_out(game, level, i) === 1;
  if (next_beat() < BEATS) air_watch(game, i, world, out ? -1 : next_beat());   // once he has seen it all, a press may be anything
  return out ? 1 : air_beat(game, level, i, next_beat);
}

// One action of a Tuliko's airing (by_day: 1 before dusk): it starts when it is due, plays once started, and a whole watch bonds her.
// Rain over her column loses it. Returns 1 when her habit has the action, 0 when she has none to play (or it has just ended).
export function air_tick(game, level, i, world, by_day) {
  const place = game_here(game);
  if (place.cr_hab[i] === HAB_NONE) return air_begin(game, level, i, world, by_day);
  if (habit_row(place.cr_sp[i], place.cr_hab[i]) !== ROW_AIR) return 0;   // her hop plays
  if (weather_rain(game.weather, game.cell % MAP_W)) {
    habit_lose(game, i);
    return 0;
  }
  return air_play(game, level, i, world);
}

// ---------- her hop down a slope ----------
// A Tuliko's hop down a slope (data/habit.mjs HAB_HOP, her habit row ROW_HOP): by day, when her round brings her to her edge and the edge
// is the lip of a drop, with no rain over her column, once a day, she stops and looks down (her tell), leans out, hops down (her second
// beat takes her to the foot: rules/drop.mjs), lands and walks on. It gives no bond and no pod. If the foot is taken when she should hop
// she waits at the lip (her tell lengthens by one each action), and after HOP_WAITS actions she walks on, the habit over. A drop a Rupar
// has dug through, or one whose lip she no longer stands on, she walks on from too. Rain over her column loses it, and a fright
// (rules/notice.mjs habit_startled) takes her down the drop at once (rules/flight.mjs). Her day's record (night.sleep) holds
// HOP_DAY_BIT from when her hop begins, so it is once a day.
const hop_rain = (game) => Number(weather_rain(game.weather, game.cell % MAP_W));

// Is her hop due, as the product of what must be so (each 1 or 0): by day, dry, named, her hop not begun today, she stands on the lip
// of a drop (or a tile north of it) at her edge, she may start a habit and no other scene of the place plays.
function hop_due(game, level, i, rt, by_day) {
  const id = game_here(game).cr_id[i];
  const fit = by_day * (1 - hop_rain(game)) * night_scene_named(game, id) * (1 - night_scene_marked(game, id, HOP_DAY_BIT));
  return fit * Number(drop_lip(game, level, i) >= 0) * habit_at_spot(game, i, rt) * habit_may_start(game, i) * habit_free(game, i);
}

// One action of a hop that plays: at the moment of the drop she needs her lip whole and her foot free; a taken foot holds her (a wait
// lengthens her tell), and the third wait is the last: she walks on, as she does at once from a lip that is no drop. The beat that takes
// her down moves her after it is said.
function hop_play(game, level, i) {
  const place = game_here(game), x = place.cr_x[i];
  const beat = place.cr_hab_n[i] + 1 - place.cr_hab_tell[i];
  if (beat !== HOP_DROP_BEAT) {
    const has = habit_play(game, level, i);
    drop_step(game, level, i, has * Number(beat === HOP_STEP_BEAT));   // the last action of her tell, silent: she steps up to the lip
    return has;
  }
  const lip = drop_lip(game, level, i), whole = Number(lip >= 0), free = whole * drop_foot_free(game, level, i, x, lip);
  if (free === 1) {
    const has = habit_play(game, level, i);
    if (has === 1) drop_go(game, i, x, lip, 0);
    return has;
  }
  if (place.cr_hab_tell[i] - habit_tell(place.cr_wary[i], place.cr_drive[i]) + (1 - whole) * HOP_WAITS < HOP_WAITS) {
    game_cr_hab_hold(game, i);
    return 1;
  }
  habit_end(game, i, DAY_LOST);
  return 0;
}

// One action of a Tuliko's hop (`by_day` 1 before dusk): it starts when it is due (her tell) and plays once started. Returns 1 when her
// habit has the action, 0 when she has none to play (or it has just ended, or another of hers plays).
export function hop_tick(game, level, i, rt, by_day) {
  const place = game_here(game);
  if (place.cr_hab[i] !== HAB_NONE && habit_row(place.cr_sp[i], place.cr_hab[i]) !== ROW_HOP) return 0;
  if (place.cr_hab[i] !== HAB_NONE) {
    if (hop_rain(game) === 0) return hop_play(game, level, i);
    habit_lose(game, i);
    return 0;
  }
  if (hop_due(game, level, i, rt, by_day) === 0) return 0;
  night_scene_mark(game, place.cr_id[i], HOP_DAY_BIT, 1);
  habit_start(game, level, i, HAB_HOP);
  return 1;
}

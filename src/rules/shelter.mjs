// What the rain does to a creature that keeps no routine, and what a wet one does (the reference's creatureTick, index.html f901589
// :3697-3711 for the weather and :3686-3689 for the curl, stepShelter :3594-3598, and the huddle of its idle branch :3727). In rain a
// creature out of cover is wet and runs for the nearest sheltered tile; under cover it huddles, and a wet one
// curls up if its kind does (the Tuikis) and may shed after three actions of it. When the rain stops it is dry and idle again; one of a
// kind that airs (the Tuliko, named at first sight) stays wet until she has aired her scales (rules/air.mjs).
// A creature that keeps a routine (the Loika, whose SP_WET shakes) is wet in rain wherever she keeps and never runs for shelter; her shake
// is her habit, not built.
// The Azkon takes no step in rain: she plants herself where she is (ST_HUDDLE, her held frame) and stays until it ends.
// Writes only through state/ (game_cr_*).
import {
  ST_IDLE, ST_ALERT, ST_WATCH, ST_APPROACH, ST_SEEK, ST_FLEE, ST_DIVE, ST_EAT, ST_SHELTER, ST_HUDDLE, ST_CURL, CURL_SHED_AT,
  CURL_DONE,
} from '../data/creatures.mjs';
import { MAP_W } from '../data/expedition.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import { SP_FLAGS, SPF_ROUTINE, SP_WET, WET_CURLS, WET_AIRS, SP_AZKON } from '../data/species.mjs';
import { game_here } from '../state/game.mjs';
import { grid_holds } from '../state/grid.mjs';
import { level_sheltered } from '../state/level.mjs';
import { weather_rain } from '../state/weather.mjs';
import { HAB_NONE } from '../data/habit.mjs';
import { sight_by_day } from './sight.mjs';
import { game_cr_state, game_cr_slide, game_cr_wet, game_cr_curl } from '../state/creature-turn.mjs';
import { DIR_DX, DIR_DY } from '../data/walk.mjs';
import { cr_can_stand, cr_step_random } from './cr-step.mjs';
import { sites_shelter_field } from './sites.mjs';
import { moment_shed_allowed, moment_shed } from './moment.mjs';
import { dive_rain } from './dive.mjs';

// The distance a tile has when no sheltered tile can be walked to from it.
const FAR = 999;

// Does it rain over the place he is in (never in a cave): made once an action for the creatures to meet.
export function shelter_raining(game, level) {
  return level.ground !== GROUND_CAVE && weather_rain(game.weather, game.cell % MAP_W) ? 1 : 0;
}

function is_sheltered(level, place, i) {
  return level_sheltered(level, place.cr_y[i] * level.grid.width + place.cr_x[i]) === 1;
}

// The walking distance to shelter from (x, y) in the field, FAR when the tile is outside the place or none can be walked to from it.
function shelter_distance(level, distance, x, y) {
  if (!grid_holds(level.grid, x, y)) return FAR;
  const value = distance[y * level.grid.width + x];
  return value < 0 ? FAR : value;
}

// The direction (0 up, 1 down, 2 left, 3 right) of the neighbour nearest shelter that it can stand on and that is nearer than where it
// stands; the first of the nearest in that order. -1 when there is none.
function nearer_shelter(game, level, i, distance) {
  const place = game_here(game);
  let best_dist = shelter_distance(level, distance, place.cr_x[i], place.cr_y[i]);
  let best = -1;
  for (let k = 0; k < 4; k++) {
    const x = place.cr_x[i] + DIR_DX[k];
    const y = place.cr_y[i] + DIR_DY[k];
    if (shelter_distance(level, distance, x, y) < best_dist && cr_can_stand(game, level, i, x, y)) {
      best_dist = shelter_distance(level, distance, x, y);
      best = k;
    }
  }
  return best;
}

// One step to the neighbour nearer the nearest tile of the field `covered` (1 sheltered, 0 open); -1 when none is nearer.
function field_dir(game, level, i, covered) {
  sites_shelter_field(level, level.cw.scratch, covered);
  return nearer_shelter(game, level, i, level.cw.scratch);
}

function slide_dir(game, i, dir) {
  const place = game_here(game);
  game_cr_slide(game, i, place.cr_x[i] + DIR_DX[dir], place.cr_y[i] + DIR_DY[dir], DIR_DX[dir]);
}

// One step to the neighbour nearer the nearest sheltered tile; a random step when none is nearer.
function step_to_shelter(game, level, i) {
  const dir = field_dir(game, level, i, 1);
  if (dir < 0) cr_step_random(game, level, i);
  else slide_dir(game, i, dir);
}

// One step from under cover toward the nearest open tile (a Tuliko's airing, rules/air.mjs). Returns 1 when it stepped: 0 when it stands in
// the open already or no open tile can be walked to.
export function shelter_step_out(game, level, i) {
  if (!is_sheltered(level, game_here(game), i)) return 0;
  const dir = field_dir(game, level, i, 0);
  if (dir >= 0) slide_dir(game, i, dir);
  return dir >= 0 ? 1 : 0;
}

// A creature that runs for shelter: a step, and under cover it huddles.
export function shelter_act(game, level, i) {
  const place = game_here(game);
  step_to_shelter(game, level, i);
  if (is_sheltered(level, place, i)) game_cr_state(game, i, ST_HUDDLE, place.cr_t[i]);
}

// An idle creature in cover while it rains huddles. Returns 1 when it does.
export function shelter_huddle(game, level, i, world) {
  const place = game_here(game);
  if (world.raining === 0 || place.cr_st[i] !== ST_IDLE || !is_sheltered(level, place, i)) return 0;
  game_cr_state(game, i, ST_HUDDLE, place.cr_t[i]);
  return 1;
}

// A wet creature curls up in cover; after CURL_SHED_AT actions of it it may drop a pod, once.
function curl_up(game, level, i) {
  const place = game_here(game);
  game_cr_state(game, i, ST_CURL, place.cr_t[i]);
  game_cr_curl(game, i, place.cr_curl[i] + 1);
  if (place.cr_curl[i] >= CURL_SHED_AT && moment_shed_allowed(game, level, i) === 1) {
    moment_shed(game, level, i);
    game_cr_curl(game, i, CURL_DONE);
  }
}

// In rain: out of cover it is wet and runs for shelter (unless it flees, dives or eats); under cover a wet one
// curls up, if its kind does. Returns 1 when that took the action.
function rain_falls(game, level, i) {
  const place = game_here(game);
  const state = place.cr_st[i];
  const wet = SP_WET[place.cr_sp[i]];
  if (!is_sheltered(level, place, i)) {
    game_cr_wet(game, i, 1);
    const busy = state === ST_FLEE || state === ST_DIVE || state === ST_EAT;
    if (!busy && dive_rain(game, level, i) === 0) game_cr_state(game, i, ST_SHELTER, place.cr_t[i]);
    return 0;
  }
  if (place.cr_wet[i] === 0 || state === ST_FLEE) return 0;
  if (wet !== WET_CURLS) return 0;
  curl_up(game, level, i);
  return 1;
}

// Dry weather and a wet creature: one that airs stays wet by day until an airing (rules/air.mjs) dries her; at dusk or night, unless her
// airing plays, and any other kind, she is dry at once.
function rain_over(game, i) {
  const place = game_here(game);
  const airs = SP_WET[place.cr_sp[i]] === WET_AIRS && (sight_by_day(game) === 1 || place.cr_hab[i] !== HAB_NONE);
  if (!airs) game_cr_wet(game, i, 0);
}

// After the rain it is no longer hiding from it: a curled, sheltering or huddling creature is idle again.
function rain_stopped(game, i) {
  const place = game_here(game);
  const state = place.cr_st[i];
  if (state === ST_CURL) game_cr_curl(game, i, 0);
  if (state === ST_CURL || state === ST_SHELTER || state === ST_HUDDLE) game_cr_state(game, i, ST_IDLE, place.cr_t[i]);
}

// The states an Azkon leaves for her stance when the rain comes: idle, alert, watching, coming to a fruit or the Call, running for cover.
// A meal, a flight, a dive and the stance itself go on.
const PLANTS_FROM = (1 << ST_IDLE) | (1 << ST_ALERT) | (1 << ST_WATCH) | (1 << ST_APPROACH) | (1 << ST_SEEK) | (1 << ST_SHELTER);

// In rain an Azkon is wet out of cover and plants herself on her tile (ST_HUDDLE).
function rain_plants(game, level, i) {
  const place = game_here(game);
  if (!is_sheltered(level, place, i)) game_cr_wet(game, i, 1);
  if (((PLANTS_FROM >> place.cr_st[i]) & 1) === 1) game_cr_state(game, i, ST_HUDDLE, place.cr_t[i]);
}

// The weather's turn with creature i. Returns 1 when its state took the action (a curl).
export function shelter_weather(game, level, i, world) {
  const place = game_here(game);
  if ((SP_FLAGS[place.cr_sp[i]] & SPF_ROUTINE) !== 0) {
    if (world.raining === 1) game_cr_wet(game, i, 1);
    return 0;
  }
  if (world.raining === 1 && place.cr_sp[i] === SP_AZKON) {
    rain_plants(game, level, i);
    return 0;
  }
  if (world.raining === 1) return rain_falls(game, level, i);
  if (place.cr_wet[i] !== 0) rain_over(game, i);
  rain_stopped(game, i);
  return 0;
}

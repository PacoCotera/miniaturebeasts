// A creature that eats comes for fruit lying on the ground, eats it where it lies and may drop a pod for the meal (the reference's
// creatureTick, index.html f901589 :3738-3745 for the seek and the eat, :3763-3769 for the choice, seekPace in logic/creatures.mjs). It
// goes for the nearest fruit he stands far enough from; it gives up when he comes too close, and it stops for none of its own routine.
// Writes only through state/ (game_cr_*, fruit_remove, game_moment_mark).
// A Loika that eats is fed for the day (rules/feed.mjs feed_ground). Not here: the "!" sign of a fruit it is too shy to come for, the Log's
// rows of a meal (the reference's observer trail) and the Hiljan's grab.
import {
  ST_IDLE, ST_SEEK, ST_EAT, ST_FULL, BOLD_CURIOUS, SEEK_RANGE, SEEK_KEEP, SEEK_KEEP_CLOSE, SEEK_PACE_FAR, SEEK_PACE_MID, EAT_T, TILE_KEY,
  MOMENT_ACT_EAT,
} from '../data/creatures.mjs';
import { EASE_GONE } from '../data/ease.mjs';
import { SP_FLAGS, SPF_EATS, SPF_ROUTINE, SP_MOMENT, MOMENT_MEAL, MOMENT_DIG } from '../data/species.mjs';
import { MSG_MEAL_EATING, MSG_MEAL_AWAY } from '../data/codes.mjs';
import { NOTE_PRI_QUIET } from '../data/day.mjs';
import { dock_known_has } from '../state/dock.mjs';
import { game_here } from '../state/game.mjs';
import { game_note_say } from '../state/note-say.mjs';
import { sight_on_screen } from './sight.mjs';
import { fruit_remove } from '../state/fruit.mjs';
import { game_cr_state, game_cr_fid, game_cr_face } from '../state/creature-turn.mjs';
import { cheb } from './cheb.mjs';
import { cr_manhattan, cr_step_toward } from './cr-step.mjs';
import { moment_award, moment_shed_allowed } from './moment.mjs';
import { feed_ground } from './feed.mjs';
import { where_of } from './where.mjs';

const NO_FRUIT = -1;

// How far he must stand from a fruit before an eater goes for it: a tile for a curious creature and in fog, else three.
function keep_of(bold, fog) {
  return bold > BOLD_CURIOUS || fog === 1 ? SEEK_KEEP_CLOSE : SEEK_KEEP;
}

// The tiles a go toward fruit `dist` tiles away covers (the reference's seekPace).
function seek_pace(dist) {
  if (dist > SEEK_PACE_FAR) return 3;
  return dist > SEEK_PACE_MID ? 2 : 1;
}

// The place in the fruit list of the fruit with this id, or NO_FRUIT.
function fruit_slot(fruit, id) {
  for (let k = 0; k < fruit.count; k++) if (fruit.id[k] === id) return k;
  return NO_FRUIT;
}

// Walks creature i toward the fruit at slot `at` as far as its pace goes; it stops where a step has nowhere to go.
function walk_to_fruit(game, level, i, at) {
  const place = game_here(game);
  const fruit = place.fruit;
  const target = fruit.y[at] * TILE_KEY + fruit.x[at];
  const pace = seek_pace(cr_manhattan(place.cr_x[i], place.cr_y[i], fruit.x[at], fruit.y[at]));
  for (let k = 0; k < pace; k++) if (cr_step_toward(game, level, i, target, k) === 0) break;
}

// The fruit an idle creature goes for: the nearest by walking distance within SEEK_RANGE (the first of a tie) that he stands `keep` tiles
// or more from; its place in the list, or NO_FRUIT.
function fruit_to_seek(game, i, keep) {
  const place = game_here(game);
  const fruit = place.fruit;
  let best = NO_FRUIT;
  let best_dist = Infinity;
  for (let k = 0; k < fruit.count; k++) {
    if (cheb(place.cr_x[i], place.cr_y[i], fruit.x[k], fruit.y[k]) > SEEK_RANGE) continue;
    const dist = cr_manhattan(place.cr_x[i], place.cr_y[i], fruit.x[k], fruit.y[k]);
    if (dist < best_dist && cheb(game.x, game.y, fruit.x[k], fruit.y[k]) >= keep) {
      best_dist = dist;
      best = k;
    }
  }
  return best;
}

// An idle creature that eats sees fruit on the ground and he is far enough off: it sets out for it and takes its first steps. A creature
// bolted from him (its ease) does not come. Returns 1 when it set out (its action is taken).
export function seek_start(game, level, i, world) {
  const place = game_here(game);
  if ((SP_FLAGS[place.cr_sp[i]] & SPF_EATS) === 0 || place.fruit.count === 0 || place.cr_ease[i] >= EASE_GONE) return 0;
  const at = fruit_to_seek(game, i, keep_of(place.cr_bold[i], world.fog));
  if (at === NO_FRUIT) return 0;
  game_cr_state(game, i, ST_SEEK, place.cr_t[i]);
  game_cr_fid(game, i, place.fruit.id[at]);
  if (cheb(place.cr_x[i], place.cr_y[i], place.fruit.x[at], place.fruit.y[at]) > 1) walk_to_fruit(game, level, i, at);
  return 1;
}

// Those going for the fruit with this id lose it: they are idle at once, not at their next turn.
function seekers_give_up(game, id) {
  const place = game_here(game);
  for (let k = 0; k < place.cr_n; k++) {
    if (place.cr_st[k] === ST_SEEK && place.cr_fid[k] === id) game_cr_state(game, k, ST_IDLE, place.cr_t[k]);
  }
}

// It is beside the fruit: the fruit is gone from the ground and it stands eating.
function eat_fruit(game, level, i, at) {
  const place = game_here(game);
  const id = place.fruit.id[at];
  const x = place.fruit.x[at];
  fruit_remove(place.fruit, at);
  seekers_give_up(game, id);
  game_cr_state(game, i, ST_EAT, EAT_T);
  if (x !== place.cr_x[i]) game_cr_face(game, i, Math.sign(x - place.cr_x[i]));
  if (sight_on_screen(game, place.cr_x[i], place.cr_y[i]) === 1) {
    game_note_say(game, MSG_MEAL_EATING, place.cr_sp[i], dock_known_has(game.dock, place.cr_sp[i]), NOTE_PRI_QUIET);
  } else {
    game_note_say(game, MSG_MEAL_AWAY, where_of(level, place.cr_x[i], place.cr_y[i], game.x, game.y), 0, NOTE_PRI_QUIET);
  }
  const first = moment_award(game, i, MOMENT_ACT_EAT);
  if (first === 1 && (SP_FLAGS[place.cr_sp[i]] & SPF_ROUTINE) !== 0) feed_ground(game, level, i);
}

// A creature going for fruit: it gives up when the fruit is gone or he came too close, eats it when it stands beside it, else walks on.
export function seek_act(game, level, i, world) {
  const place = game_here(game);
  const at = fruit_slot(place.fruit, place.cr_fid[i]);
  if (at === NO_FRUIT || cheb(game.x, game.y, place.fruit.x[at], place.fruit.y[at]) < keep_of(place.cr_bold[i], world.fog) - 1) {
    game_cr_state(game, i, ST_IDLE, place.cr_t[i]);
  } else if (cheb(place.cr_x[i], place.cr_y[i], place.fruit.x[at], place.fruit.y[at]) <= 1) {
    eat_fruit(game, level, i, at);
  } else {
    walk_to_fruit(game, level, i, at);
  }
}

// A creature that stands eating: when its time is up it is full if its kind's moment is a meal and it may shed, else idle.
export function seek_eat_act(game, level, i) {
  const place = game_here(game);
  const left = place.cr_t[i] - 1;
  if (left > 0) {
    game_cr_state(game, i, ST_EAT, left);
    return;
  }
  const moment = SP_MOMENT[place.cr_sp[i]];
  const full = (moment === MOMENT_MEAL || moment === MOMENT_DIG) && moment_shed_allowed(game, level, i) === 1;
  game_cr_state(game, i, full ? ST_FULL : ST_IDLE, 0);
}

// A creature that eats comes for fruit lying on the ground, eats it where it lies and may drop a pod for the meal (the reference's
// creatureTick, index.html f901589 :3738-3745 for the seek and the eat, :3763-3769 for the choice, seekPace in logic/creatures.mjs). It
// goes for the nearest fruit he stands far enough from; it gives up when he comes too close, and it stops for none of its own routine.
// Writes only through state/ (game_cr_*, fruit_remove, game_moment_mark).
// A kind that drinks (and does not eat) goes the same way for a full dew cup while the dew lies, drinks beside it and leaves it full.
// A Loika that eats is fed for the day (rules/moment.mjs moment_ate). Not here: the "!" sign of a fruit it is too shy to come for, the
// Log's rows of a meal (the reference's observer trail) and the Hiljan's grab.
import {
  ST_IDLE, ST_SEEK, ST_EAT, BOLD_CURIOUS, SEEK_RANGE, SEEK_KEEP, SEEK_KEEP_CLOSE, SEEK_PACE_FAR, SEEK_PACE_MID, EAT_T, TILE_KEY,
  MOMENT_ACT_EAT,
} from '../data/creatures.mjs';
import { EASE_GONE } from '../data/ease.mjs';
import { SP_FLAGS, SPF_EATS, SPF_DRINKS, SPF_ROUND, SP_MOMENT, MOMENT_MEAL, SP_PEPLOS, SP_WICKLE } from '../data/species.mjs';
import { MSG_MEAL_EATING, MSG_MEAL_AWAY, MSG_DREW_EATING, MSG_DREW_AWAY } from '../data/codes.mjs';
import { NOTE_PRI_QUIET, PART_NIGHT } from '../data/day.mjs';
import { FEAT_CUP } from '../data/pieces.mjs';
import { kind_told } from './told.mjs';
import { game_here } from '../state/game.mjs';
import { game_note_say } from '../state/note-say.mjs';
import { sight_on_screen } from './sight.mjs';
import { fruit_remove } from '../state/fruit.mjs';
import { cup_full } from '../state/pieces.mjs';
import { day_part, dew_lies } from '../state/night.mjs';
import { moment_acts_of } from '../state/moment.mjs';
import { game_cr_state, game_cr_fid, game_cr_face } from '../state/creature-turn.mjs';
import { cheb } from './cheb.mjs';
import { cr_manhattan, cr_step_toward } from './cr-step.mjs';
import { moment_ate, moment_award, moment_nap_start } from './moment.mjs';
import { dew_start, dew_waits } from './habit.mjs';
import { stand_hidden } from './stand.mjs';
import { round_meal_end, round_over } from './round.mjs';
import { where_of } from './where.mjs';

const NO_FRUIT = -1;
const NO_CUP = -1;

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
  if (drinks(place, i)) return cup_start(game, level, i, world);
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
    game_note_say(game, MSG_MEAL_EATING, place.cr_sp[i], kind_told(game, place.cr_sp[i]), NOTE_PRI_QUIET);
  } else {
    game_note_say(game, MSG_MEAL_AWAY, where_of(level, place.cr_x[i], place.cr_y[i], game.x, game.y), 0, NOTE_PRI_QUIET);
  }
  moment_ate(game, level, i);
}

// The dew cups of a drinker's seek. cr_fid keeps the cup's place in the level's list.

// A kind that drinks and does not eat.
function drinks(place, i) {
  const flags = SP_FLAGS[place.cr_sp[i]];
  return (flags & SPF_DRINKS) !== 0 && (flags & SPF_EATS) === 0;
}

// May a drinker go for a cup now: the dew lies, it is not night, and it has not drunk this expedition.
function dew_open(game, place, i) {
  const part = day_part(game.spent);
  return dew_lies(part) === 1 && part !== PART_NIGHT && (moment_acts_of(game.moment, place.cr_id[i]) & MOMENT_ACT_EAT) === 0;
}

// The full cup at slot `slot`: 1 when it is a cup, still full, and he stands `keep` tiles or more from it.
function cup_open(game, level, slot, keep) {
  if (level.feat_kind[slot] !== FEAT_CUP || !cup_full(level, game_here(game).piece, slot)) return 0;
  return cheb(game.x, game.y, level.feat_x[slot], level.feat_y[slot]) >= keep ? 1 : 0;
}

// May drinker i drink from the cup at `slot` now she is beside it: any kind may, but a Wickle only from a cup on the tile east or west of
// her (her frames are drawn from the side, she leans toward it).
function cup_drinkable(level, place, i, slot) {
  if (place.cr_sp[i] !== SP_WICKLE) return 1;
  return level.feat_y[slot] === place.cr_y[i] && Math.abs(level.feat_x[slot] - place.cr_x[i]) === 1 ? 1 : 0;
}

// Does a creature other than i stand on (x, y).
function tile_taken(place, i, x, y) {
  for (let k = 0; k < place.cr_n; k++) {
    if (k !== i && place.cr_x[k] === x && place.cr_y[k] === y) return 1;
  }
  return 0;
}

// Can a Wickle not drink at the cup at `slot`: others stand on both the tile east and the tile west of it, and she drinks from no other.
function cup_sides_taken(level, place, i, slot) {
  if (place.cr_sp[i] !== SP_WICKLE) return 0;
  const x = level.feat_x[slot];
  const y = level.feat_y[slot];
  return tile_taken(place, i, x - 1, y) === 1 && tile_taken(place, i, x + 1, y) === 1 ? 1 : 0;
}

// The nearest full cup within SEEK_RANGE by walking distance (the first of a tie) that he stands `keep` tiles or more from, or NO_CUP.
function cup_to_seek(game, level, i, keep) {
  const place = game_here(game);
  let best = NO_CUP;
  let best_dist = Infinity;
  for (let slot = 0; slot < level.feat_n; slot++) {
    const x = level.feat_x[slot];
    const y = level.feat_y[slot];
    if (!cup_open(game, level, slot, keep) || cheb(place.cr_x[i], place.cr_y[i], x, y) > SEEK_RANGE) continue;
    if (cup_sides_taken(level, place, i, slot) === 1) continue;
    // a Wickle beside a cup on her wrong side stands and drinks from none
    if (cheb(place.cr_x[i], place.cr_y[i], x, y) <= 1 && cup_drinkable(level, place, i, slot) === 0) return NO_CUP;
    const dist = cr_manhattan(place.cr_x[i], place.cr_y[i], x, y);
    if (dist < best_dist) {
      best_dist = dist;
      best = slot;
    }
  }
  return best;
}

// Walks drinker i toward the cup at `slot` as far as its pace goes.
function walk_to_cup(game, level, i, slot) {
  const place = game_here(game);
  const target = level.feat_y[slot] * TILE_KEY + level.feat_x[slot];
  const pace = seek_pace(cr_manhattan(place.cr_x[i], place.cr_y[i], level.feat_x[slot], level.feat_y[slot]));
  for (let k = 0; k < pace; k++) if (cr_step_toward(game, level, i, target, k) === 0) break;
}

// An idle drinker sees a full cup while the dew lies and he is far enough off: it sets out for it. Returns 1 when it set out.
function cup_start(game, level, i, world) {
  const place = game_here(game);
  if (!dew_open(game, place, i) || place.cr_ease[i] >= EASE_GONE) return 0;
  const slot = cup_to_seek(game, level, i, keep_of(place.cr_bold[i], world.fog));
  if (slot === NO_CUP) return 0;
  game_cr_state(game, i, ST_SEEK, place.cr_t[i]);
  game_cr_fid(game, i, slot);
  if (cheb(place.cr_x[i], place.cr_y[i], level.feat_x[slot], level.feat_y[slot]) > 1) walk_to_cup(game, level, i, slot);
  return 1;
}

// Has drinker i no cause left to go for the cup at `slot`: the dew is gone, the cup is not open to him, or a Wickle finds both sides taken.
function cup_given_up(game, level, i, slot, keep) {
  const place = game_here(game);
  if (!dew_open(game, place, i) || !cup_open(game, level, slot, keep)) return 1;
  return cup_sides_taken(level, place, i, slot);
}

// A drinker going for a cup: it gives up (cup_given_up), drinks beside it, else walks on.
function cup_act(game, level, i, world) {
  const place = game_here(game);
  const slot = place.cr_fid[i];
  const keep = keep_of(place.cr_bold[i], world.fog) - 1;
  if (cup_given_up(game, level, i, slot, keep) === 1) {
    game_cr_state(game, i, ST_IDLE, place.cr_t[i]);
  } else if (cheb(place.cr_x[i], place.cr_y[i], level.feat_x[slot], level.feat_y[slot]) <= 1) {
    cup_arrived(game, level, i, world);
  } else {
    walk_to_cup(game, level, i, slot);
  }
}

// What a named Peplos does beside her cup: DEW_WAIT while another creature plays a habit (she stays, her drink not taken), DEW_START when
// her dew began (dew_start, rules/habit.mjs; not on a tile a picture hides), else DEW_NO and she drinks as one that is not named.
const DEW_NO = 0;
const DEW_START = 1;
const DEW_WAIT = 2;
function cup_dew(game, level, i, world) {
  const place = game_here(game);
  if (place.cr_sp[i] !== SP_PEPLOS || stand_hidden(level, place.cr_x[i], place.cr_y[i]) !== 0) return DEW_NO;
  if (dew_waits(game, i, world) === 1) return DEW_WAIT;
  return dew_start(game, level, i, world) === 1 ? DEW_START : DEW_NO;
}

// It is beside the cup it went for: it gives up when it may not drink there, else drinks, or finds dew (cup_dew).
function cup_arrived(game, level, i, world) {
  const place = game_here(game);
  const slot = place.cr_fid[i];
  if (cup_drinkable(level, place, i, slot) === 0) {
    game_cr_state(game, i, ST_IDLE, place.cr_t[i]);
    return;
  }
  const dew = cup_dew(game, level, i, world);
  if (dew === DEW_WAIT) return;
  if (dew === DEW_START) cup_face(game, level, i, slot);
  else drink_cup(game, level, i, slot);
}

// It faces the cup it is beside.
function cup_face(game, level, i, slot) {
  const place = game_here(game);
  const x = level.feat_x[slot];
  if (x !== place.cr_x[i]) game_cr_face(game, i, Math.sign(x - place.cr_x[i]));
}

// It is beside the cup: it stands drinking, facing it. The cup stays full.
function drink_cup(game, level, i, slot) {
  const place = game_here(game);
  game_cr_state(game, i, ST_EAT, EAT_T);
  cup_face(game, level, i, slot);
  if (sight_on_screen(game, place.cr_x[i], place.cr_y[i]) === 1) {
    game_note_say(game, MSG_DREW_EATING, place.cr_sp[i], kind_told(game, place.cr_sp[i]), NOTE_PRI_QUIET);
  } else {
    game_note_say(game, MSG_DREW_AWAY, where_of(level, place.cr_x[i], place.cr_y[i], game.x, game.y), 0, NOTE_PRI_QUIET);
  }
  moment_award(game, i, MOMENT_ACT_EAT);
}

// A creature going for fruit: it gives up when the fruit is gone or he came too close, eats it when it stands beside it, else walks on.
export function seek_act(game, level, i, world) {
  const place = game_here(game);
  if (drinks(place, i)) {
    cup_act(game, level, i, world);
    return;
  }
  const at = fruit_slot(place.fruit, place.cr_fid[i]);
  if (at === NO_FRUIT || cheb(game.x, game.y, place.fruit.x[at], place.fruit.y[at]) < keep_of(place.cr_bold[i], world.fog) - 1) {
    game_cr_state(game, i, ST_IDLE, place.cr_t[i]);
  } else if (cheb(place.cr_x[i], place.cr_y[i], place.fruit.x[at], place.fruit.y[at]) <= 1) {
    eat_fruit(game, level, i, at);
  } else {
    walk_to_fruit(game, level, i, at);
  }
}

// A creature that stands eating: when its time is up an Untuva that ate a stop of her round is idle again, or naps after her afternoon's;
// any other whose kind's moment is a meal naps (a fruit he put down also ends an Untuva's round for the day), and one whose moment is a
// dig is full if it may shed, else idle.
export function seek_eat_act(game, level, i) {
  const place = game_here(game);
  const left = place.cr_t[i] - 1;
  if (left > 0) {
    game_cr_state(game, i, ST_EAT, left);
    return;
  }
  const stop = round_meal_end(game, i);
  if (stop >= 0) {
    if (stop === 1) moment_nap_start(game, i, 1);
    else game_cr_state(game, i, ST_IDLE, 0);
    return;
  }
  const moment = SP_MOMENT[place.cr_sp[i]];
  if (moment === MOMENT_MEAL) {
    if ((SP_FLAGS[place.cr_sp[i]] & SPF_ROUND) !== 0) round_over(game, i);
    moment_nap_start(game, i, 0);
    return;
  }
  game_cr_state(game, i, ST_IDLE, 0);
}

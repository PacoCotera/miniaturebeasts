// One wait, whole (the reference's waitTick, index.html f901589 :3278): what he sees is read before, a light is spent, the place turns, one
// idle creature in sight steps when none moved, and the words say what changed. Keeping still (rules/keep.mjs) calls it up to ten times a
// press and the check button's plain wait once, so the pieces of a wait live here and nowhere else.
// The routine step tests a tile as the reference's `occupant` does: a creature that is not hiding, a set piece, a pod, a fruit, a tuft, a
// slab's leftover and him. Not covered: the partner (the rewrite has none), and the ground: stand_ground also refuses the kinds of tile
// nobody stands on (a wade, scree, a bank, a step), which `occupant` lets a creature step onto.
import { MSG_NOTHING_MOVING, MSG_WAIT_WORDS } from '../data/codes.mjs';
import { COST_WAIT, NOTE_PRI_QUIET } from '../data/day.mjs';
import { CR_MAX, ST_IDLE } from '../data/creatures.mjs';
import { OFFER_NONE } from '../data/ease.mjs';
import { DIR_COUNT, DIR_DX, DIR_DY } from '../data/walk.mjs';
import { game_here, game_note_add, game_count_wait } from '../state/game.mjs';
import { game_cr_move } from '../state/creature-turn.mjs';
import { day_spend } from './day.mjs';
import { act_mark, act_turn } from './act-turn.mjs';
import { sight_reaches } from './sight.mjs';
import { feed_note_stepped } from './feed.mjs';
import { stand_on, stand_ground, STAND_LOIKA } from './stand.mjs';
import { wait_words_before, wait_words_diff, wait_words_pack } from './wait-words.mjs';

// What a wait does is no step of his: the creatures hear nothing of him.
const NO_STEP = { moved: 0, gait: 0, px: 0, py: 0, cell: 0, turned: 0, strike: -1, reach: 0, waiting: 1, offered: OFFER_NONE };
const MARK = { days: 0, part: 0 };

// The creatures in sight before the wait, by their id: where each stood.
const seen_id = new Int16Array(CR_MAX);
const seen_x = new Uint8Array(CR_MAX);
const seen_y = new Uint8Array(CR_MAX);
let seen_count = 0;

function seen_take(game) {
  const place = game_here(game);
  seen_count = 0;
  for (let i = 0; i < place.cr_n; i++) {
    if (place.cr_hide[i] !== 0 || !sight_reaches(game, place.cr_x[i], place.cr_y[i])) continue;
    seen_id[seen_count] = place.cr_id[i];
    seen_x[seen_count] = place.cr_x[i];
    seen_y[seen_count] = place.cr_y[i];
    seen_count += 1;
  }
}

// Where creature `id` is in the snapshot, or -1 when it was not in sight before the wait.
function seen_of(id) {
  for (let at = 0; at < seen_count; at++) if (seen_id[at] === id) return at;
  return -1;
}

// Did a creature that was in sight before and is in sight now stand on another tile.
function seen_moved(game, place) {
  for (let i = 0; i < place.cr_n; i++) {
    const at = seen_of(place.cr_id[i]);
    if (at < 0 || place.cr_hide[i] !== 0 || !sight_reaches(game, place.cr_x[i], place.cr_y[i])) continue;
    if (seen_x[at] !== place.cr_x[i] || seen_y[at] !== place.cr_y[i]) return 1;
  }
  return 0;
}

// A creature a routine step may take: in sight before and now, not hiding, idle.
function idle_one(game, place, i) {
  if (place.cr_hide[i] !== 0 || place.cr_st[i] !== ST_IDLE || seen_of(place.cr_id[i]) < 0) return 0;
  return sight_reaches(game, place.cr_x[i], place.cr_y[i]);
}

function idle_count(game, place) {
  let count = 0;
  for (let i = 0; i < place.cr_n; i++) count += idle_one(game, place, i);
  return count;
}

// The nth of those, in the place's order.
function idle_nth(game, place, nth) {
  let at = 0;
  for (let i = 0; i < place.cr_n; i++) {
    if (idle_one(game, place, i) === 0) continue;
    if (at === nth) return i;
    at += 1;
  }
  return -1;
}

// Is the tile free for a creature to step on: ground, and nothing stands there but a creature that is hiding.
function tile_free(game, lv, x, y, self) {
  if (!stand_ground(lv, x, y)) return 0;
  return (stand_on(game, lv, x, y, self) & ~STAND_LOIKA) === 0 ? 1 : 0;
}

// The way creature `i` steps: among the free tiles round her, the nearest to him when that is more than one tile off, else the farthest
// (the reference sorts by distance, stably: the first of equal nearest tiles and the last of equal farthest ones in the order up, down,
// left, right). -1 when none is free.
function step_way(game, lv, place, i) {
  let near = -1;
  let far = -1;
  let near_dist = 0;
  let far_dist = 0;
  for (let way = 0; way < DIR_COUNT; way++) {
    const x = place.cr_x[i] + DIR_DX[way];
    const y = place.cr_y[i] + DIR_DY[way];
    if (!tile_free(game, lv, x, y, i)) continue;
    const dist = Math.abs(x - game.x) + Math.abs(y - game.y);
    if (near < 0 || dist < near_dist) { near = way; near_dist = dist; }
    if (far < 0 || dist >= far_dist) { far = way; far_dist = dist; }
  }
  return near_dist > 1 ? near : far;
}

// While he waits, if no creature in sight moved, one idle one takes a visible routine step: toward him when it can, else away.
function wait_step(game, lv) {
  const place = game_here(game);
  if (seen_count === 0 || seen_moved(game, place) === 1) return;
  const count = idle_count(game, place);
  if (count === 0) return;
  const i = idle_nth(game, place, game.acts % count);
  const way = step_way(game, lv, place, i);
  if (way < 0) return;
  game_cr_move(game, i, place.cr_x[i] + DIR_DX[way], place.cr_y[i] + DIR_DY[way], DIR_DX[way]);
  feed_note_stepped(game);
}

// One wait. places: the places he may walk to (null: the one place alone); offered: the id of the creature being offered fruit while he
// keeps still, or none (she does not walk and her stay does not count: rules/ease.mjs, rules/creatures.mjs). The words: what changed at the
// lowest priority, or that nothing is moving when this wait made no note at all.
export function wait_light(game, lv, places, offered = OFFER_NONE) {
  game_count_wait(game);
  seen_take(game);
  wait_words_before(game);
  const made = game.note_made;
  act_mark(game, MARK);
  day_spend(game, lv, COST_WAIT);
  NO_STEP.offered = offered;
  act_turn(game, lv, places, NO_STEP, MARK);
  wait_step(game, lv);
  if (wait_words_diff(game) > 0) game_note_add(game, {
    kind: MSG_WAIT_WORDS, a: wait_words_pack(0), b: wait_words_pack(1), pri: NOTE_PRI_QUIET, age: 0,
  });
  else if (game.note_made === made) game_note_add(game, { kind: MSG_NOTHING_MOVING, a: 0, b: 0, pri: NOTE_PRI_QUIET, age: 0 });
}

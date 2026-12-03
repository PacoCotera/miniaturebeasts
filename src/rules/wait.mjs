// One wait, whole (the reference's waitTick, index.html f901589 :3278): what he sees is read before, a light is spent, the place turns, one
// idle creature in sight steps when none moved, and the words say what changed. Keeping still (rules/keep.mjs) calls it up to ten times a
// press and the check button's plain wait once, so the pieces of a wait live here and nowhere else.
// The routine step tests a tile as the reference's `occupant` does: a creature that is not hiding, a set piece, a pod, a fruit, a tuft, a slab's
// leftover and him. Not covered: the partner (the rewrite has none), and the ground: stand_ground also refuses the kinds of tile nobody
// stands on (a wade, scree, a bank, a step), which `occupant` lets a creature step onto.
import { MSG_NOTHING_MOVING, MSG_WAIT_WORDS } from '../data/codes.mjs';
import { COST_WAIT, NOTE_PRI_QUIET } from '../data/day.mjs';
import { CR_MAX, ST_IDLE } from '../data/creatures.mjs';
import { DIR_COUNT, DIR_DX, DIR_DY } from '../data/walk.mjs';
import { game_here, game_note_add } from '../state/game.mjs';
import { game_cr_move } from '../state/creature.mjs';
import { day_spend } from './day.mjs';
import { act_mark, act_turn } from './act-turn.mjs';
import { sight_has } from './sight.mjs';
import { stand_on, stand_ground, STAND_LOIKA } from './stand.mjs';
import { wait_words_before, wait_words_diff, wait_words_pack } from './wait-words.mjs';

// What a wait does is no step of his: the creatures hear nothing of him.
const NO_STEP = { moved: 0, gait: 0, px: 0, py: 0, cell: 0, turned: 0 };
const MARK = { days: 0, part: 0 };

// The creatures in sight before the wait, by their id: where each stood.
const seen_id = new Int16Array(CR_MAX);
const seen_x = new Uint8Array(CR_MAX);
const seen_y = new Uint8Array(CR_MAX);
let seen_n = 0;

function seen_take(g) {
  const pl = game_here(g);
  seen_n = 0;
  for (let i = 0; i < pl.cr_n; i++) {
    if (pl.cr_hide[i] !== 0 || !sight_has(g, pl.cr_x[i], pl.cr_y[i])) continue;
    seen_id[seen_n] = pl.cr_id[i];
    seen_x[seen_n] = pl.cr_x[i];
    seen_y[seen_n] = pl.cr_y[i];
    seen_n += 1;
  }
}

// Where creature `id` stood before the wait, as the place of the note in the snapshot, or -1 when it was not in sight.
function seen_of(id) {
  for (let k = 0; k < seen_n; k++) if (seen_id[k] === id) return k;
  return -1;
}

// The creatures in the snapshot that are not hiding and are in sight still: how many, and whether one of them moved.
function seen_moved(g, pl) {
  for (let i = 0; i < pl.cr_n; i++) {
    const k = seen_of(pl.cr_id[i]);
    if (k >= 0 && pl.cr_hide[i] === 0 && sight_has(g, pl.cr_x[i], pl.cr_y[i]) && (seen_x[k] !== pl.cr_x[i] || seen_y[k] !== pl.cr_y[i])) return 1;
  }
  return 0;
}

// The creatures a routine step may take, in the place's order: seen before and now, not hiding, idle.
function idle_count(g, pl) {
  let n = 0;
  for (let i = 0; i < pl.cr_n; i++) if (idle_one(g, pl, i)) n += 1;
  return n;
}

function idle_one(g, pl, i) {
  return pl.cr_hide[i] === 0 && pl.cr_st[i] === ST_IDLE && seen_of(pl.cr_id[i]) >= 0 && sight_has(g, pl.cr_x[i], pl.cr_y[i]) ? 1 : 0;
}

// The nth of those.
function idle_nth(g, pl, n) {
  let at = 0;
  for (let i = 0; i < pl.cr_n; i++) {
    if (!idle_one(g, pl, i)) continue;
    if (at === n) return i;
    at += 1;
  }
  return -1;
}

// Is the tile free for a creature to step on: ground, and nothing stands there but a creature that is hiding.
function tile_free(g, lv, x, y, self) {
  if (!stand_ground(lv, x, y)) return 0;
  return (stand_on(g, lv, x, y, self) & ~STAND_LOIKA) === 0 ? 1 : 0;
}

// While he waits, if no creature in sight moved, one idle one takes a visible routine step: toward him when it can, else away. Among the
// free tiles round her, the nearest to him when that is more than one tile off, else the farthest (the reference's sort is stable: the
// first of equal tiles in the order up, down, left, right).
function wait_step(g, lv) {
  const pl = game_here(g);
  if (seen_n === 0 || seen_moved(g, pl) !== 0) return;
  const n = idle_count(g, pl);
  if (n === 0) return;
  const i = idle_nth(g, pl, g.acts % n);
  let near = -1;
  let far = -1;
  let near_d = 0;
  let far_d = 0;
  for (let d = 0; d < DIR_COUNT; d++) {
    const x = pl.cr_x[i] + DIR_DX[d];
    const y = pl.cr_y[i] + DIR_DY[d];
    if (!tile_free(g, lv, x, y, i)) continue;
    const dist = Math.abs(x - g.x) + Math.abs(y - g.y);
    if (near < 0 || dist < near_d) { near = d; near_d = dist; }
    if (far < 0 || dist >= far_d) { far = d; far_d = dist; }
  }
  if (near < 0) return;
  const d = near_d > 1 ? near : far;
  const dx = DIR_DX[d];
  game_cr_move(g, i, pl.cr_x[i] + dx, pl.cr_y[i] + DIR_DY[d], dx);
}

// One wait. w: the places he may walk to (null: the one place alone). The words: what changed at the lowest priority, or that nothing is
// moving when this wait made no note at all.
export function wait_light(g, lv, w) {
  seen_take(g);
  wait_words_before(g);
  const made = g.note_made;
  act_mark(g, MARK);
  day_spend(g, lv, COST_WAIT);
  act_turn(g, lv, w, NO_STEP, MARK);
  wait_step(g, lv);
  if (wait_words_diff(g) > 0) game_note_add(g, MSG_WAIT_WORDS, wait_words_pack(0), wait_words_pack(1), NOTE_PRI_QUIET, 0);
  else if (g.note_made === made) game_note_add(g, MSG_NOTHING_MOVING, 0, 0, NOTE_PRI_QUIET, 0);
}

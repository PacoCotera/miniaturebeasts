// Slabs: a heavy stone that stands in the way and can be pushed one tile along the way the explorer faces. What lay under it shows on its first push: a pod on its old tile, 2 Essence, or 1 Data;
// what does not fit in a hold that is nearly full stays on the old tile to take later. As the reference's pushSlab, takeSlabLeft and occupant (index.html, commit f901589).
// Writes only through state/ (state/hold.mjs, state/game.mjs); reads the level record.
import { DIR_DX, DIR_DY } from '../data/walk.mjs';
import { FEAT_SLAB, UNDER_POD, UNDER_MAT, UNDER_FIND, MAT_S, MAT_D, CAP, NOSTAND } from '../data/hold.mjs';
import { EV_PUSHED, EV_TOOK_LEFT, MSG_SLAB_BUDGE, MSG_PUSH_POD, MSG_PUSH_MAT, MSG_PUSH_FIND, MSG_FULL } from '../data/codes.mjs';
import { game_events_clear, game_msg_clear, game_count_press, game_set_msg, game_emit, game_here } from '../state/game.mjs';
import { slab_move, slab_set_left, slab_x_now, slab_y_now, podw_at } from '../state/hold.mjs';
import { level_feat_at, level_walks } from '../state/level.mjs';
import { hold_mat_add } from './hold.mjs';
import { pods_put_slab } from './pods.mjs';
import { creatures_stand_at } from './creatures.mjs';

// Where slab `slot` lies now: its tile in the baked place, or the one it was pushed to.
export function slabs_x(g, lv, slot) {
  return slab_x_now(game_here(g).slab, slot, lv.feat_x[slot]);
}

export function slabs_y(g, lv, slot) {
  return slab_y_now(game_here(g).slab, slot, lv.feat_y[slot]);
}

// The slab lying on tile (x, y) as its place in the list, or -1.
export function slabs_at(g, lv, x, y) {
  for (let s = 0; s < lv.feat_n; s++) {
    if (lv.feat_kind[s] === FEAT_SLAB && slabs_x(g, lv, s) === x && slabs_y(g, lv, s) === y) return s;
  }
  return -1;
}

// The slab whose old tile this is and that left something on it, or -1.
export function slabs_left_at(g, lv, x, y) {
  for (let s = 0; s < lv.feat_n; s++) {
    if (lv.feat_kind[s] === FEAT_SLAB && lv.feat_x[s] === x && lv.feat_y[s] === y && game_here(g).slab.left[s] > 0) return s;
  }
  return -1;
}

// The supply a slab's find goes to: Essence under a "mat" slab, Data under a "find" one.
function supply_of(lv, slot) {
  return lv.feat_under[slot] === UNDER_MAT ? MAT_S : MAT_D;
}

// Whether a slab may be pushed onto (tx, ty): inside the place's inner ring, a tile that does not block and that can be stood on, and nothing there (a bush, another slab, a pod, what a slab left, the explorer).
function slabs_can_go(g, lv, tx, ty) {
  const grid = lv.grid;
  if (tx < 1 || ty < 1 || tx >= grid.w - 1 || ty >= grid.h - 1) return 0;
  const kind = grid.tiles[ty * grid.w + tx];
  if (!level_walks(lv, ty * grid.w + tx) || NOSTAND[kind]) return 0;
  if (level_feat_at(lv, tx, ty) >= 0 || slabs_at(g, lv, tx, ty) >= 0 || slabs_left_at(g, lv, tx, ty) >= 0) return 0;
  if (podw_at(game_here(g).pod, tx, ty) >= 0 || creatures_stand_at(g, tx, ty)) return 0;   // a wild Loika is in the way as a pod is
  return g.x === tx && g.y === ty ? 0 : 1;
}

// The first push of a slab shows what lay under it.
function slabs_reveal(g, lv, slot) {
  const pl = game_here(g);
  const under = lv.feat_under[slot];
  if (under === UNDER_POD) {
    pods_put_slab(g, lv, slot);
    game_set_msg(g, MSG_PUSH_POD, 0, 0);
    return;
  }
  const k = supply_of(lv, slot);
  const n = under === UNDER_MAT ? 2 : under === UNDER_FIND ? 1 : 0;
  if (n === 0) return;
  const fits = CAP - g.hold.mat[k] >= n;
  const got = hold_mat_add(g, k, n);
  if (fits) {
    game_set_msg(g, k === MAT_S ? MSG_PUSH_MAT : MSG_PUSH_FIND, got, 0);
  } else {
    game_set_msg(g, MSG_FULL, k, 0);
    slab_set_left(pl.slab, slot, n - got);
  }
}

// The check button on a slab: it moves one tile the way the explorer faces, or the press is refused with nothing spent (the reference's "The slab won't budge that way").
// Returns 1 when it moved, which is when the act costs light.
export function slabs_push(g, lv, slot) {
  const pl = game_here(g);
  game_events_clear(g);
  game_msg_clear(g);
  game_count_press(g);
  const tx = slabs_x(g, lv, slot) + DIR_DX[g.facing];
  const ty = slabs_y(g, lv, slot) + DIR_DY[g.facing];
  if (slabs_can_go(g, lv, tx, ty) === 0) {
    game_set_msg(g, MSG_SLAB_BUDGE, 0, 0);
    return 0;
  }
  const first = pl.slab.moved[slot] === 0;
  slab_move(pl.slab, slot, tx, ty);
  game_emit(g, EV_PUSHED, slot, lv.feat_under[slot]);
  if (first) slabs_reveal(g, lv, slot);
  return 1;
}

// The check button on the old tile of a pushed slab that left something: what fits goes in; a full hold says so and nothing is spent. Returns 1 when something was taken.
export function slabs_take_left(g, lv, slot) {
  const pl = game_here(g);
  if (pl.slab.left[slot] <= 0) return 0;
  game_events_clear(g);
  game_msg_clear(g);
  const k = supply_of(lv, slot);
  const left = pl.slab.left[slot];
  if (g.hold.mat[k] >= CAP) {
    game_set_msg(g, MSG_FULL, k, 0);
    return 0;
  }
  game_count_press(g);
  const got = hold_mat_add(g, k, left);
  slab_set_left(pl.slab, slot, left - got);
  game_emit(g, EV_TOOK_LEFT, k, got);
  if (got >= left) game_set_msg(g, k === MAT_S ? MSG_PUSH_MAT : MSG_PUSH_FIND, got, 0);
  else game_set_msg(g, MSG_FULL, k, 0);
  return 1;
}

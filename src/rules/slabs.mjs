// Slabs: a heavy stone that stands in the way and can be pushed one tile along the way the explorer faces. What lay under it shows on its
// first push: a pod on its old tile, 2 Essence, or 1 Data; what does not fit in a hold that is nearly full stays on the old tile to take
// later. As the reference's pushSlab, takeSlabLeft and occupant (index.html, commit f901589). Writes only through state/
// (state/hold.mjs, state/game.mjs); reads the level record.
import { DIR_DX, DIR_DY } from '../data/walk.mjs';
import { UNDER_NONE, UNDER_POD, UNDER_MAT, UNDER_FIND, MAT_S, MAT_D, CAP } from '../data/hold.mjs';
import { EV_PUSHED, EV_TOOK_LEFT, MSG_SLAB_BUDGE, MSG_PUSH_POD, MSG_PUSH_MAT, MSG_PUSH_FIND, MSG_FULL } from '../data/codes.mjs';
import {
  game_events_clear, game_msg_clear, game_count_press, game_set_msg, game_emit, game_here, game_press_start,
} from '../state/game.mjs';
import { slab_move, slab_set_left } from '../state/hold.mjs';
import { hold_mat_add } from './hold.mjs';
import { pods_put_slab } from './pods.mjs';
import {
  slabs_x, slabs_y, stand_on, stand_ground, STAND_PIECE, STAND_LOIKA_OUT, STAND_PAWN, STAND_POD, STAND_SLAB, STAND_LEFT, STAND_FRUIT,
} from './stand.mjs';

// The supply a slab's find goes to: Essence under a "mat" slab, Data under a "find" one.
function supply_of(lv, slot) {
  return lv.feat_under[slot] === UNDER_MAT ? MAT_S : MAT_D;
}

// Whether a slab may be pushed onto (tx, ty): inside the place's inner ring, ground that can be stood on, and nothing there (a bush,
// another slab, a pod, what a slab left, a wild Loika in sight, the explorer).
function slabs_can_go(game, lv, tx, ty) {
  const grid = lv.grid;
  if (tx < 1 || ty < 1 || tx >= grid.width - 1 || ty >= grid.height - 1) return 0;
  if (!stand_ground(lv, tx, ty)) return 0;
  return stand_on(game, lv, tx, ty, -1) & (STAND_PIECE | STAND_SLAB | STAND_LEFT | STAND_POD | STAND_LOIKA_OUT | STAND_PAWN | STAND_FRUIT) ?
    0 :
    1;
}

// The first push of a slab shows what lay under it.
function slabs_reveal(game, lv, slot) {
  const pl = game_here(game);
  const under = lv.feat_under[slot];
  if (under === UNDER_POD) {
    pods_put_slab(game, lv, slot);
    game_set_msg(game, MSG_PUSH_POD, 0, 0);
    return;
  }
  const k = supply_of(lv, slot);
  const count = under === UNDER_MAT ? 2 : under === UNDER_FIND ? 1 : 0;
  if (count === 0) return;
  const fits = CAP - game.hold.mat[k] >= count;
  const got = hold_mat_add(game, k, count);
  if (fits) {
    game_set_msg(game, k === MAT_S ? MSG_PUSH_MAT : MSG_PUSH_FIND, got, 0);
  } else {
    game_set_msg(game, MSG_FULL, k, 0);
    slab_set_left(pl.slab, slot, count - got);
  }
}

// The check button on a slab: it moves one tile the way the explorer faces, or the press is refused with nothing spent (the reference's
// "The slab won't budge that way"). Returns 1 when it moved, which is when the act costs light.
export function slabs_push(game, lv, slot) {
  const pl = game_here(game);
  game_press_start(game);
  const tx = slabs_x(game, lv, slot) + DIR_DX[game.facing];
  const ty = slabs_y(game, lv, slot) + DIR_DY[game.facing];
  if (slabs_can_go(game, lv, tx, ty) === 0) {
    game_set_msg(game, MSG_SLAB_BUDGE, 0, 0);
    return 0;
  }
  const first = pl.slab.moved[slot] === 0;
  slab_move(pl.slab, slot, tx, ty);
  game_emit(game, EV_PUSHED, slot, first ? lv.feat_under[slot] : UNDER_NONE);
  if (first) slabs_reveal(game, lv, slot);
  return 1;
}

// The check button on the old tile of a pushed slab that left something: what fits goes in; a full hold says so and nothing is spent.
// Returns 1 when something was taken.
export function slabs_take_left(game, lv, slot) {
  const pl = game_here(game);
  if (pl.slab.left[slot] <= 0) return 0;
  game_events_clear(game);
  game_msg_clear(game);
  const k = supply_of(lv, slot);
  const left = pl.slab.left[slot];
  if (game.hold.mat[k] >= CAP) {
    game_set_msg(game, MSG_FULL, k, 0);
    return 0;
  }
  game_count_press(game);
  const got = hold_mat_add(game, k, left);
  slab_set_left(pl.slab, slot, left - got);
  game_emit(game, EV_TOOK_LEFT, k, got);
  if (got >= left) game_set_msg(game, k === MAT_S ? MSG_PUSH_MAT : MSG_PUSH_FIND, got, 0);
  else game_set_msg(game, MSG_FULL, k, 0);
  return 1;
}

// What the peek marks in the place in play (the reference's drawLookAround: leftItemsAll kept to pods, slabs and fruit, sorted by row):
// each thing still to take that is in sight, as its mark and its tile. A pod lying where it can be reached, a bush that shows
// fruit. (A slab's leftovers are listed by the reference too, but its mark is an empty slot: nothing is drawn.) Writes nothing in
// the game; the record is the caller's.
import { FEAT_MAX, FEAT_BUSH } from '../data/walk.mjs';
import { WORLD_POD_MAX, GROUND_CAVE } from '../data/hold.mjs';
import { FEAT_STONE, FEAT_CUP, FEAT_MARK, PIECE_TUFT_MAX } from '../data/pieces.mjs';
import {
  LOOK_MARK_POD, LOOK_MARK_FRUIT, LOOK_MARK_CHARGE, LOOK_MARK_WARM, LOOK_MARK_DEW, LOOK_MARK_TUFT, LOOK_MARK_STRIKE
} from '../data/look.mjs';
import { game_here } from '../state/game.mjs';
import { stone_charge, stone_warm, cup_full } from '../state/pieces.mjs';
import { seen_is_seen } from './seen.mjs';
import { finds_reachable_near, finds_fruit_in_sight } from './finds.mjs';
import { marks_check_a } from './marks.mjs';

const LOOK_MARK_NONE = -1;

export function peek_new() {
  const room = FEAT_MAX + WORLD_POD_MAX + PIECE_TUFT_MAX;
  return { count: 0, mark: new Uint8Array(room), x: new Uint8Array(room), y: new Uint8Array(room) };
}

// One thing at (x, y), put in among the others by its row: after those on the same row or above (the reference's sort is stable).
function peek_add(out, mark, x, y) {
  let at = out.count;
  while (at > 0 && out.y[at - 1] > y) {
    out.mark[at] = out.mark[at - 1];
    out.x[at] = out.x[at - 1];
    out.y[at] = out.y[at - 1];
    at -= 1;
  }
  out.mark[at] = mark;
  out.x[at] = x;
  out.y[at] = y;
  out.count += 1;
}

// Is tile (x, y) one a thing to take on it is marked on: in sight, and where the explorer could reach
// it (the reference's `see` of leftItemsAll).
function peek_sees(game, lv, x, y) {
  return seen_is_seen(game, lv, x, y) === 1 && finds_reachable_near(lv, x, y) === 1;
}

// The mark of the set piece `s` of the level's list, or LOOK_MARK_NONE: a stone holding a storm charge or warm this turn, a full cup, a
// strike mark a press could read now (the reference's leftItemsAll).
function piece_mark(game, lv, feature) {
  const piece = game_here(game).piece;
  const k = lv.feat_kind[feature];
  // a cave's pieces are not drawn
  if (lv.ground === GROUND_CAVE || !peek_sees(game, lv, lv.feat_x[feature], lv.feat_y[feature])) return LOOK_MARK_NONE;
  if (k === FEAT_STONE) {
    if (stone_charge(lv, piece, feature) > 0) return LOOK_MARK_CHARGE;
    return stone_warm(lv, piece, {
      slot: feature, id: lv.feat_id[feature], cave: 0,
    }, game.trip.turn) === 1 ? LOOK_MARK_WARM : LOOK_MARK_NONE;
  }
  if (k === FEAT_CUP) return cup_full(lv, piece, feature) ? LOOK_MARK_DEW : LOOK_MARK_NONE;
  // unfaded, unread, and what it gives fits the hold
  if (k === FEAT_MARK) return marks_check_a(game, lv, feature) > 0 ? LOOK_MARK_STRIKE : LOOK_MARK_NONE;
  return LOOK_MARK_NONE;
}

// The mark of thing `s` of the level's list (a bush with fruit, a stone, a cup, a strike mark), or LOOK_MARK_NONE.
function feat_mark(game, lv, feature) {
  if (lv.feat_kind[feature] === FEAT_BUSH) return finds_fruit_in_sight(game, lv, feature) ? LOOK_MARK_FRUIT : LOOK_MARK_NONE;
  return piece_mark(game, lv, feature);
}

// The tufts lying in sight, put in among the rest (a cave's are not drawn).
function tufts_add(out, game, lv) {
  const piece = game_here(game).piece;
  for (let i = 0; i < piece.tuft_n && lv.ground !== GROUND_CAVE; i++) {
    if (peek_sees(game, lv, piece.tuft_x[i], piece.tuft_y[i])) peek_add(out, LOOK_MARK_TUFT, piece.tuft_x[i], piece.tuft_y[i]);
  }
}

// out: the record of peek_new, filled again. The list is the reference's: the pods first, then the place's own things in its order, then
// the tufts; a row's order is that order.
export function peek_fill(out, game, lv) {
  const pl = game_here(game);
  out.count = 0;
  for (let i = 0; i < pl.pod.count; i++) {
    if (pl.pod.hid[i] === 0 && peek_sees(game, lv, pl.pod.x[i], pl.pod.y[i])) peek_add(out, LOOK_MARK_POD, pl.pod.x[i], pl.pod.y[i]);
  }
  for (let feature = 0; feature < lv.feat_n; feature++) {
    const mark = feat_mark(game, lv, feature);
    if (mark !== LOOK_MARK_NONE) peek_add(out, mark, lv.feat_x[feature], lv.feat_y[feature]);
  }
  tufts_add(out, game, lv);
}

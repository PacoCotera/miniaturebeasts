// What is left to take in sight, by kind: the pods lying in the place, what pushed slabs left on their old tiles, the fruit of the bushes
// and the fruit on the ground, and (for the Call's list only) slabs not yet pushed. As the reference's leftItemsAll / barItems /
// callExtras (index.html, commit f901589): an item counts when its tile is lifted and ground to reach it lies beside it. For each kind
// the count and the way to the nearest one; for the bottom line, the one nearest of all and how many there are. The caller owns the
// record; nothing in the game changes.
import {
  FEAT_BUSH, WAY_CLOSE, WAY_N, WAY_S, WAY_W, WAY_E, PLACE_MAX_W, PLACE_MAX_H,
} from '../data/walk.mjs';
import { game_here } from '../state/game.mjs';
import {
  FEAT_SLAB, LEFT_POD, LEFT_DEW, LEFT_STRIKE, LEFT_TUFT, LEFT_SLAB, LEFT_FRUIT, LEFT_SLAB_NEW, LEFT_KINDS, LEFT_BAR_KINDS, LEFT_WAY_BASE,
  LEFT_COUNT_BASE
} from '../data/hold.mjs';
import { FEAT_STONE, FEAT_CUP, FEAT_MARK } from '../data/pieces.mjs';
import { stones_left } from './stones.mjs';
import { cups_left, tufts_left } from './cups.mjs';
import { marks_left } from './marks.mjs';
import { seen_is_seen } from './seen.mjs';
import { cheb } from './cheb.mjs';
import { finds_way_of, finds_reachable_near, finds_fruit_in_sight } from './finds.mjs';
import { sites_field } from './sites.mjs';

export function left_new() {
  return {
    count: new Uint8Array(LEFT_KINDS), way: new Uint8Array(LEFT_KINDS),
    bar_n: 0,          // what the bottom line counts: pods, left-over slab finds and fruit
    near_kind: 0,      // the kind of the one nearest of them
    near_way: WAY_CLOSE,
    best_d: new Int16Array(LEFT_KINDS),
  };
}

// The way to something at (x, y) from the explorer: within 2 tiles it is close by, else the compass word.
function way_to(game, x, y) {
  if (cheb(x, y, game.x, game.y) <= 2) return WAY_CLOSE;
  return finds_way_of(x - game.x, y - game.y);
}

// Whether the item at (x, y) counts: its tile is lifted and ground to reach it lies beside it (the reference's `see`).
export function left_sees(game, lv, x, y) {
  return seen_is_seen(game, lv, x, y) && finds_reachable_near(lv, x, y);
}

// Counts one item of `kind` at (x, y). The nearest of a kind is the first of the nearest in the order the items are met (the reference's
// reduce keeps the earlier on a tie).
function left_item(game, out, kind, x, y) {
  const distance = cheb(x, y, game.x, game.y);
  if (out.count[kind] === 0 || distance < out.best_d[kind]) {
    out.best_d[kind] = distance;
    out.way[kind] = way_to(game, x, y);
  }
  out.count[kind] += 1;
}

// Everything the Call lists, all the kinds.
export function left_total(out) {
  let total = 0;
  for (let k = 0; k < LEFT_KINDS; k++) total += out.count[k];
  return total;
}

// What kind of left-to-take place s of feat kind k is, 0 for nothing: LEFT_CHARGE or LEFT_WARM for a stone, LEFT_DEW for
// a cup, LEFT_STRIKE for a mark.
function piece_left_kind(game, lv, k, feature) {
  if (k === FEAT_STONE) return stones_left(game, lv, feature);
  if (k === FEAT_CUP) return cups_left(game, lv, feature) !== 0 ? LEFT_DEW : 0;
  return marks_left(game, lv, feature) !== 0 ? LEFT_STRIKE : 0;
}

// The kind of the thing to take (stone, cup or mark) at place s of the level's list, counted when its tile is lifted and ground to
// reach it lies beside it (the reference's `see`); the modules of the stone family say whether there is anything to take (each
// answers nothing until it is built).
function left_piece(game, lv, out, feature) {
  const k = lv.feat_kind[feature];
  if (k !== FEAT_STONE && k !== FEAT_CUP && k !== FEAT_MARK) return;
  const x = lv.feat_x[feature];
  const y = lv.feat_y[feature];
  if (!left_sees(game, lv, x, y)) return;
  const kind = piece_left_kind(game, lv, k, feature);
  if (kind !== 0) left_item(game, out, kind, x, y);
}

// The tufts lying in the place come after the fruit on the ground (the reference's live.tf).
function left_tufts(game, lv, out) {
  const piece = game_here(game).piece;
  for (let i = 0; i < piece.tuft_n; i++) {
    const x = piece.tuft_x[i];
    const y = piece.tuft_y[i];
    if (left_sees(game, lv, x, y) && tufts_left(game, i) !== 0) left_item(game, out, LEFT_TUFT, x, y);
  }
}

// The Call's message carries the way to each kind's nearest and each kind's count, one digit a kind, kind 0 the lowest (the bases and
// what is told at most: data/hold.mjs).
export function left_pack_ways(out) {
  let sum = 0;
  for (let k = LEFT_KINDS - 1; k >= 0; k--) sum = sum * LEFT_WAY_BASE + out.way[k];
  return sum;
}

export function left_pack_counts(out) {
  let sum = 0;
  for (let k = LEFT_KINDS - 1; k >= 0; k--) {
    const top = LEFT_COUNT_BASE[k] - 1;
    sum = sum * LEFT_COUNT_BASE[k] + (out.count[k] > top ? top : out.count[k]);
  }
  return sum;
}

// The pods lying in the place that are in sight (the reference's live.pods).
function left_pods(game, lv, out) {
  const pod = game_here(game).pod;
  for (let i = 0; i < pod.count; i++) {
    if (pod.hid[i] === 0 && left_sees(game, lv, pod.x[i], pod.y[i])) left_item(game, out, LEFT_POD, pod.x[i], pod.y[i]);
  }
}

// What a slab left: a find waiting on its tile, or (when it was never moved and shows no find yet) a slab not yet pushed.
function left_slab(game, lv, out, feature) {
  const slab = game_here(game).slab;
  const x = lv.feat_x[feature];
  const y = lv.feat_y[feature];
  if (!left_sees(game, lv, x, y)) return;
  if (slab.left[feature] > 0) left_item(game, out, LEFT_SLAB, x, y);
  else if (slab.moved[feature] === 0 && slab.left[feature] < 0) left_item(game, out, LEFT_SLAB_NEW, x, y);
}

// The place's features in their order: slabs, a bush's fruit in sight, and the stones, cups and marks.
function left_features(game, lv, out) {
  for (let feature = 0; feature < lv.feat_n; feature++) {
    const kind = lv.feat_kind[feature];
    if (kind === FEAT_SLAB) left_slab(game, lv, out, feature);
    else if (kind === FEAT_BUSH && finds_fruit_in_sight(game, lv, feature)) {
      left_item(game, out, LEFT_FRUIT, lv.feat_x[feature], lv.feat_y[feature]);
    }
    else left_piece(game, lv, out, feature);
  }
}

// The fruit on the ground comes after the bushes' (the reference's live.fr): one he put down counts wherever it lies.
function left_ground_fruit(game, lv, out) {
  const fruit = game_here(game).fruit;
  for (let i = 0; i < fruit.count; i++) {
    if (fruit.put[i] === 1 || left_sees(game, lv, fruit.x[i], fruit.y[i])) left_item(game, out, LEFT_FRUIT, fruit.x[i], fruit.y[i]);
  }
}

// The bottom line counts the first three kinds, and names the nearest of all of them: the first in the order pods, slab finds, fruit when
// two are as near (the reference's barItems).
function left_bar(out) {
  out.bar_n = 0;
  out.near_kind = LEFT_FRUIT;
  out.near_way = WAY_CLOSE;
  let best = -1;
  for (let k = 0; k < LEFT_BAR_KINDS; k++) {
    out.bar_n += out.count[k];
    if (out.count[k] > 0 && (best < 0 || out.best_d[k] < best)) {
      best = out.best_d[k];
      out.near_kind = k;
      out.near_way = out.way[k];
    }
  }
}

export function left_fill(game, lv, out) {
  out.count.fill(0);
  out.way.fill(WAY_CLOSE);
  left_pods(game, lv, out);
  left_features(game, lv, out);
  left_ground_fruit(game, lv, out);
  left_tufts(game, lv, out);
  left_bar(out);
}


// ---------- the way to the fruit, while he has a Loika to feed and none in his hand ----------
const WALK = new Int16Array(PLACE_MAX_W * PLACE_MAX_H);    // left_feed_fruit: the walking distance from him
const ROUTE = new Int16Array(PLACE_MAX_W * PLACE_MAX_H);   // and from the tile he stands on to take the nearest fruit
const SIDE_DX = [0, 0, -1, 1];
const SIDE_DY = [-1, 1, 0, 0];
const SIDE_WAY = [WAY_N, WAY_S, WAY_W, WAY_E];

// The tile beside a bush with fruit that he can walk to soonest, into NEAR (x, y, bush); 0 when none. WALK is his walking field.
const NEAR = { col: 0, row: 0, bush: -1, dist: -1 };

// Does tile (x, y) beside bush `feature` beat the best stand so far (walkable, and nearer by the walk)? Then it is the best.
function stand_try(lv, feature, col, row) {
  if (col < 0 || row < 0 || col >= lv.grid.width || row >= lv.grid.height) return;
  const dist = WALK[row * lv.grid.width + col];
  if (dist < 0 || (NEAR.dist >= 0 && dist >= NEAR.dist)) return;
  NEAR.col = col;
  NEAR.row = row;
  NEAR.bush = feature;
  NEAR.dist = dist;
}

function nearest_stand(game, lv) {
  NEAR.dist = -1;
  for (let feature = 0; feature < lv.feat_n; feature++) {
    if (lv.feat_kind[feature] !== FEAT_BUSH || game_here(game).bare[feature]) continue;
    for (let side = 0; side < 4; side++) stand_try(lv, feature, lv.feat_x[feature] + SIDE_DX[side], lv.feat_y[feature] + SIDE_DY[side]);
  }
  return NEAR.dist >= 0 ? 1 : 0;
}

// The side of his first step toward tile (col, row), or `fallback` when no step is found.
function first_step_way(game, lv, col, row, fallback) {
  const width = lv.grid.width;
  sites_field(lv, col, row, null, ROUTE);
  for (let side = 0; side < 4; side++) {
    const nx = game.x + SIDE_DX[side];
    const ny = game.y + SIDE_DY[side];
    if (nx < 0 || ny < 0 || nx >= width || ny >= lv.grid.height || ROUTE[ny * width + nx] < 0) continue;
    if (ROUTE[ny * width + nx] < ROUTE[game.y * width + game.x]) return SIDE_WAY[side];
  }
  return fallback;
}

// A Loika is met and not fed and his hand is empty: the bar names the nearest bush with fruit that he can walk to, in sight or not (a tile
// still under the veil does not hide it). The way is the first step of the walk, so water or rock between never points him at a shore:
// `out.left` counts it, `out.near` is fruit and `out.way` the side of the step ("close by" within 2 tiles). No bush to walk to: no change.
export function left_feed_fruit(out, game, lv) {
  sites_field(lv, game.x, game.y, null, WALK);
  if (nearest_stand(game, lv) === 0) return;
  if (out.lcount[LEFT_FRUIT] === 0) out.left += 1;   // fruit in sight is counted already
  out.near = LEFT_FRUIT;
  const bx = lv.feat_x[NEAR.bush];
  const by = lv.feat_y[NEAR.bush];
  out.way = cheb(bx, by, game.x, game.y) <= 2 ? WAY_CLOSE : first_step_way(game, lv, NEAR.col, NEAR.row, way_to(game, bx, by));
}

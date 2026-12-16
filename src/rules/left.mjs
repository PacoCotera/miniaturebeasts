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
import { sites_field, sites_rim_refuses, SITE_FIELD } from './sites.mjs';
import { her_fruit_put, her_fruit_lead_put } from '../state/her.mjs';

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
const SIDE_DX = [0, 0, -1, 1];
const SIDE_DY = [-1, 1, 0, 0];
const SIDE_WAY = [WAY_N, WAY_S, WAY_W, WAY_E];

// The walking distance to the tile on `side` of bush `feature` (-1: off the place or not reachable). `walk` is his walking field.
function stand_dist(lv, walk, feature, side) {
  const col = lv.feat_x[feature] + SIDE_DX[side];
  const row = lv.feat_y[feature] + SIDE_DY[side];
  return col < 0 || row < 0 || col >= lv.grid.width || row >= lv.grid.height ? -1 : walk[row * lv.grid.width + col];
}

// The stand he walks to soonest to take fruit, as bush * 4 + side; -1 when no bush with fruit can be walked to.
function nearest_stand(game, lv, walk) {
  let best = -1;
  let best_dist = -1;
  for (let feature = 0; feature < lv.feat_n; feature++) {
    if (lv.feat_kind[feature] !== FEAT_BUSH || game_here(game).bare[feature]) continue;
    for (let side = 0; side < 4; side++) {
      const dist = stand_dist(lv, walk, feature, side);
      if (dist < 0 || (best_dist >= 0 && dist >= best_dist)) continue;
      best = feature * 4 + side;
      best_dist = dist;
    }
  }
  return best;
}

// The side of his first step toward tile (col, row), or `fallback` when no step is found.
function first_step_way(game, lv, col, row, fallback) {
  sites_field(lv, col, row, null, SITE_FIELD);
  return step_down_way(game, lv, fallback);
}

// With SITE_FIELD filled toward a tile: the side of his first step that lowers the walking distance, or `fallback`.
function step_down_way(game, lv, fallback) {
  const width = lv.grid.width;
  for (let side = 0; side < 4; side++) {
    const nx = game.x + SIDE_DX[side];
    const ny = game.y + SIDE_DY[side];
    if (nx < 0 || ny < 0 || nx >= width || ny >= lv.grid.height || SITE_FIELD[ny * width + nx] < 0) continue;
    if (SITE_FIELD[ny * width + nx] < SITE_FIELD[game.y * width + game.x]) return SIDE_WAY[side];
  }
  return fallback;
}

// The compass step of each way (WAY_CLOSE, N, NE, E, SE, S, SW, W, NW): across and down.
const WAY_DX = [0, 0, 1, 1, 1, 0, -1, -1, -1];
const WAY_DY = [0, -1, -1, 0, 1, 1, 1, 0, -1];

// Whether a step by (dx, dy) from where he stands walks nearer to the tile the field in SITE_FIELD leads to: the tile can be walked to and
// its walking distance is shorter than his own.
function step_nears(game, lv, dx, dy) {
  const width = lv.grid.width;
  const nx = game.x + dx;
  const ny = game.y + dy;
  if (nx < 0 || ny < 0 || nx >= width || ny >= lv.grid.height) return 0;
  const there = SITE_FIELD[ny * width + nx];
  return there >= 0 && there < SITE_FIELD[game.y * width + game.x] ? 1 : 0;
}

// The side a line gives toward the FIXED tile (col, row) in his own place, from the compass side `way`: the compass while a step that way
// (either leg of a corner) can be walked and brings him nearer by the walking field, else the side of the first step of the walking way
// round water, wall or edge. Every step of the walking way brings him nearer, so the line never turns back while he walks round. The
// compass when no walking way exists, and WAY_CLOSE stays.
export function left_way_round(game, lv, col, row, way) {
  if (way === WAY_CLOSE) return way;
  sites_field(lv, col, row, null, SITE_FIELD);
  if (SITE_FIELD[game.y * lv.grid.width + game.x] < 0) return way;
  const dx = WAY_DX[way];
  const dy = WAY_DY[way];
  if ((dx !== 0 && step_nears(game, lv, dx, 0) === 1) || (dy !== 0 && step_nears(game, lv, 0, dy) === 1)) return way;
  return step_down_way(game, lv, way);
}

// The stand of the bush the fruit line is held to (state/her.mjs fruit_bush) when it is in this place, still has fruit and can be walked to
// (the side of it he reaches soonest), as bush * 4 + side; -1 when none is held or it cannot lead him any more.
function held_stand(game, lv, walk) {
  const her = game.her;
  const bush = her.fruit_bush;
  if (bush < 0 || her.fruit_cell !== game.cell || bush >= lv.feat_n || lv.feat_kind[bush] !== FEAT_BUSH) return -1;
  if (game_here(game).bare[bush]) return -1;
  let best = -1;
  let best_dist = -1;
  for (let side = 0; side < 4; side++) {
    const dist = stand_dist(lv, walk, bush, side);
    if (dist >= 0 && (best_dist < 0 || dist < best_dist)) {
      best = bush * 4 + side;
      best_dist = dist;
    }
  }
  return best;
}

// The way opposite to `way` on the compass ring (N and S, NE and SW, E and W, SE and NW).
function way_opposite(way) {
  return ((way + 3) % 8) + 1;
}

// How many steps shorter a new route must be than going on the way he was led, to turn him back (owner 12-16).
const TURN_BACK_GAIN = 8;

// The fruit line's lead is packed as way * LEAD_LEN + length of the route it keeps.
const LEAD_LEN = 65536;

// Whether the step from where he stands to (nx, ny) can be walked toward the tile SITE_FIELD leads to.
function step_ok(game, lv, nx, ny) {
  const width = lv.grid.width;
  if (nx < 0 || ny < 0 || nx >= width || ny >= lv.grid.height) return 0;
  return SITE_FIELD[ny * width + nx] >= 0 && !sites_rim_refuses(lv, game.x, game.y, nx, ny) ? 1 : 0;
}

// Whether he can go on the way `way` (either leg of a corner).
function step_open(game, lv, way) {
  const across = WAY_DX[way] !== 0 && step_ok(game, lv, game.x + WAY_DX[way], game.y) === 1;
  return across || (WAY_DY[way] !== 0 && step_ok(game, lv, game.x, game.y + WAY_DY[way]) === 1) ? 1 : 0;
}

// Whether the route he was led by (her.fruit_lead_way, her.fruit_len) is the one to keep for bush
// `bush`: it is held, the new route's first
// step is its opposite, going on is open, and the new route (`len` steps) is not shorter than going on by more than TURN_BACK_GAIN.
function fruit_keeps_way(game, lv, bush, way, len) {
  const her = game.her;
  const before = her.fruit_lead_way;
  const held = her.fruit_bush === bush && her.fruit_cell === game.cell && her.fruit_len >= 1;
  if (before <= 0 || way !== way_opposite(before) || !held) return 0;
  return step_open(game, lv, before) === 1 && her.fruit_len - 1 - len <= TURN_BACK_GAIN ? 1 : 0;
}

// Fills LEAD for the stand tile (col, row) of the bush: the first step of the walking route from where he stands. While the bush is held
// and that first step is the opposite of the way he was last led, it is taken only when the route is shorter than going on (the route he
// was led by, one step less) by more than TURN_BACK_GAIN steps, or when going on is blocked; else LEAD is the way he was led.
// Run-time only.
function fruit_lead(game, lv, bush, col, row) {
  const way = first_step_way(game, lv, col, row, way_to(game, lv.feat_x[bush], lv.feat_y[bush]));
  const len = Math.max(SITE_FIELD[game.y * lv.grid.width + game.x], 0);
  const keep = fruit_keeps_way(game, lv, bush, way, len) === 1;
  return keep ? game.her.fruit_lead_way * LEAD_LEN + game.her.fruit_len - 1 : way * LEAD_LEN + len;
}

// The bush he is led to: the held one, else the nearest with fruit (nearest_stand). Fills his walking field in SITE_FIELD. -1 for none.
function fruit_stand(game, lv) {
  sites_field(lv, game.x, game.y, null, SITE_FIELD);
  const held = held_stand(game, lv, SITE_FIELD);
  return held >= 0 ? held : nearest_stand(game, lv, SITE_FIELD);
}

// After a press: while the fruit line shows (`on`: status.mjs fruit_line_on) the bush he is led to is held to ONE bush, until he has its
// fruit, it has none, or it cannot be walked to; then the nearest is held. When the line does not show it lets go, so the hold starts at
// the nearest bush at the moment the line first shows. Run-time only (her.fruit_bush), no save field.
export function left_hold_fruit(game, lv, on) {
  if (!on || lv === null) {
    her_fruit_put(game.her, -1, -1);
    return;
  }
  const stand = fruit_stand(game, lv);
  her_fruit_put(game.her, stand < 0 ? -1 : game.cell, stand < 0 ? -1 : stand >> 2);
  if (stand < 0) return;
  const bush = stand >> 2;
  if (cheb(lv.feat_x[bush], lv.feat_y[bush], game.x, game.y) <= 2) return;   // close by: the way he was led stays as it was
  const side = stand & 3;
  const lead = fruit_lead(game, lv, bush, lv.feat_x[bush] + SIDE_DX[side], lv.feat_y[bush] + SIDE_DY[side]);
  her_fruit_lead_put(game.her, Math.floor(lead / LEAD_LEN), lead % LEAD_LEN);
}

// A Loika is met and not fed and his hand is empty: the bar and the top line name the bush he is led to (the held one, else the nearest
// with fruit that he can walk to, in sight or not: a tile
// still under the veil does not hide it). The way is the first step of the walk, so water or rock between never points him at a shore:
// `out.left` counts it, `out.near` is fruit and `out.way` the side of the step ("close by" within 2 tiles). Returns 1 when it named a bush;
// no bush to walk to: 0, and nothing changed.
export function left_feed_fruit(out, game, lv) {
  const stand = fruit_stand(game, lv);
  if (stand < 0) return 0;
  if (out.lcount[LEFT_FRUIT] === 0) out.left += 1;   // fruit in sight is counted already
  out.near = LEFT_FRUIT;
  const bush = stand >> 2;
  const side = stand & 3;
  const bx = lv.feat_x[bush];
  const by = lv.feat_y[bush];
  const walk = () => Math.floor(fruit_lead(game, lv, bush, bx + SIDE_DX[side], by + SIDE_DY[side]) / LEAD_LEN);
  out.way = cheb(bx, by, game.x, game.y) <= 2 ? WAY_CLOSE : walk();
  return 1;
}

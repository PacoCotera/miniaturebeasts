// What is left to take in sight, by kind: the pods lying in the place, what pushed slabs left on their old tiles, the fruit of the bushes
// and the fruit on the ground, and (for the Call's list only) slabs not yet pushed. As the reference's leftItemsAll / barItems /
// callExtras (index.html, commit f901589): an item counts when its tile is lifted and ground to reach it lies beside it. For each kind
// the count and the way to the nearest one; for the bottom line, the one nearest of all and how many there are. The caller owns the
// record; nothing in the game changes.
import {
  FEAT_BUSH, WAY_CLOSE, WAY_N, WAY_S, WAY_W, WAY_E, PLACE_MAX_W, PLACE_MAX_H,
} from '../data/walk.mjs';
import { game_here, game_place } from '../state/game.mjs';
import {
  FEAT_SLAB, LEFT_POD, LEFT_DEW, LEFT_STRIKE, LEFT_TUFT, LEFT_SLAB, LEFT_FRUIT, LEFT_SLAB_NEW, LEFT_KINDS, LEFT_BAR_KINDS, LEFT_WAY_BASE,
  LEFT_COUNT_BASE, LEFT_CHARGE, LEFT_WARM,
} from '../data/hold.mjs';
import { FEAT_STONE, FEAT_CUP, FEAT_MARK } from '../data/pieces.mjs';
import { SWEEP_BOLT, SWEEP_WARM } from '../data/map.mjs';
import { stones_left } from './stones.mjs';
import { bed_kept } from './bed.mjs';
import { day_level } from './day.mjs';
import { cups_left, tufts_left } from './cups.mjs';
import { marks_left } from './marks.mjs';
import { seen_is_seen } from './seen.mjs';
import { cheb } from './cheb.mjs';
import { finds_way_of, finds_reachable_near, finds_fruit_in_sight } from './finds.mjs';
import { sites_field, sites_rim_refuses, SITE_FIELD, REACHED } from './sites.mjs';
import { her_fruit_put, her_fruit_in_put } from '../state/her.mjs';
import { idle_way_of } from './idle-way.mjs';
import { MAP_W } from '../data/expedition.mjs';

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
export function way_to(game, x, y) {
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

// Steps along the walking route the fruit line looks ahead for its side word: the first step alone flips at a corner he steps over.
const AHEAD = 3;

// With SITE_FIELD filled toward a tile: the side of the step from (x, y) that lowers the walking distance most, or -1 when none does.
function route_step(lv, x, y) {
  const width = lv.grid.width;
  let best = -1;
  let low = SITE_FIELD[y * width + x];
  for (let side = 0; side < 4; side++) {
    const nx = x + SIDE_DX[side];
    const ny = y + SIDE_DY[side];
    if (nx < 0 || ny < 0 || nx >= width || ny >= lv.grid.height || SITE_FIELD[ny * width + nx] < 0) continue;
    if (SITE_FIELD[ny * width + nx] >= low || sites_rim_refuses(lv, x, y, nx, ny) === 1) continue;
    best = side;
    low = SITE_FIELD[ny * width + nx];
  }
  return best;
}

// The compass side from him to the tile AHEAD steps along the walking route toward tile (col, row) (the tile itself when the route is
// shorter), or `fallback` when no step is found.
function ahead_way(game, lv, col, row, fallback) {
  sites_field(lv, col, row, null, SITE_FIELD);
  let x = game.x;
  let y = game.y;
  for (let i = 0; i < AHEAD; i++) {
    const side = route_step(lv, x, y);
    if (side < 0) break;
    x += SIDE_DX[side];
    y += SIDE_DY[side];
  }
  return x === game.x && y === game.y ? fallback : finds_way_of(x - game.x, y - game.y);
}

// With SITE_FIELD filled toward a tile: the side of his first step that lowers the walking distance, or `fallback`.
function step_down_way(game, lv, fallback) {
  const width = lv.grid.width;
  for (let side = 0; side < 4; side++) {
    const nx = game.x + SIDE_DX[side];
    const ny = game.y + SIDE_DY[side];
    if (nx < 0 || ny < 0 || nx >= width || ny >= lv.grid.height || SITE_FIELD[ny * width + nx] < 0) continue;
    if (sites_rim_refuses(lv, game.x, game.y, nx, ny) === 1) continue;
    if (SITE_FIELD[ny * width + nx] < SITE_FIELD[game.y * width + game.x]) return SIDE_WAY[side];
  }
  return fallback;
}

// The compass step of each way (WAY_CLOSE, N, NE, E, SE, S, SW, W, NW): across and down.
const WAY_DX = [0, 0, 1, 1, 1, 0, -1, -1, -1];
const WAY_DY = [0, -1, -1, 0, 1, 1, 1, 0, -1];

// Whether a step by (dx, dy) from where he stands can be walked now: the tile is in the place, is reached by the field in SITE_FIELD (not
// water, wall or a tile a creature stands on) and has no rim line across the step.
function step_open(game, lv, dx, dy) {
  const width = lv.grid.width;
  const nx = game.x + dx;
  const ny = game.y + dy;
  if (nx < 0 || ny < 0 || nx >= width || ny >= lv.grid.height) return 0;
  return SITE_FIELD[ny * width + nx] >= 0 && sites_rim_refuses(lv, game.x, game.y, nx, ny) === 0 ? 1 : 0;
}

// Whether a step by (dx, dy) from where he stands walks nearer to the tile the field in SITE_FIELD leads to: the step can be walked and its
// walking distance is shorter than his own, with no rim line across the step (a tile beyond a rim line can lie nearer by another way).
function step_nears(game, lv, dx, dy) {
  const here = SITE_FIELD[game.y * lv.grid.width + game.x];
  return step_open(game, lv, dx, dy) === 1 && SITE_FIELD[(game.y + dy) * lv.grid.width + game.x + dx] < here ? 1 : 0;
}

// The plain side of a step along one axis: N, S, W or E.
function leg_side(dx, dy) {
  return dx === 0 ? (dy > 0 ? WAY_S : WAY_N) : (dx > 0 ? WAY_E : WAY_W);
}

// Whether a step by (dx, dy) can be taken now: open (step_open) and no creature of his place stands on the tile (a hiding one lets him on).
function step_free(game, lv, dx, dy) {
  const here = game_here(game);
  for (let i = 0; i < here.cr_n; i++) if (here.cr_hide[i] === 0 && here.cr_x[i] === game.x + dx && here.cr_y[i] === game.y + dy) return 0;
  return step_open(game, lv, dx, dy);
}

// The side for `way` (one leg of it brings him nearer): a corner with one of its two legs he cannot take now (water, wall, a creature's
// tile) gives the other leg's plain side when that leg brings him nearer; both legs free (or a plain side), the way as it is.
function open_leg_way(game, lv, dx, dy, way) {
  if (dx === 0 || dy === 0) return way;
  const free_x = step_free(game, lv, dx, 0);
  if (free_x === step_free(game, lv, 0, dy)) return way;
  const leg_dx = free_x === 1 ? dx : 0;
  const leg_dy = free_x === 1 ? 0 : dy;
  return step_nears(game, lv, leg_dx, leg_dy) === 1 ? leg_side(leg_dx, leg_dy) : way;
}

// REACHED marks the tiles the creatures of his place stand on now, but not a hiding one's: he may step onto it (a scratch every other walk
// fills again before it reads it).
function creatures_close(game, lv) {
  const here = game_here(game);
  REACHED.fill(0);
  for (let i = 0; i < here.cr_n; i++) {
    if (here.cr_hide[i] === 0) REACHED[here.cr_y[i] * lv.grid.width + here.cr_x[i]] = 1;
  }
}

// The side a line gives toward the FIXED tile (col, row) in his own place, from the compass side `way`: the compass while a step that way
// (either leg of a corner) can be walked and brings him nearer by the walking field, a corner with one leg he cannot take giving the other
// leg's plain side; else the side of the first step of the walking way round water, wall or edge. Every step of the walking way brings him
// nearer, so the line never turns back while he walks round. The compass when no walking way exists, and WAY_CLOSE stays. The tiles the
// creatures of his place stand on now (not one hiding in a hole) are closed, so the first step is never one a press would refuse
// ("A Loika is there"); when no way is left with them closed, the way is asked with them open.
export function left_way_round(game, lv, col, row, way) {
  if (way === WAY_CLOSE) return way;
  creatures_close(game, lv);
  sites_field(lv, col, row, REACHED, SITE_FIELD);
  if (SITE_FIELD[game.y * lv.grid.width + game.x] < 0) sites_field(lv, col, row, null, SITE_FIELD);
  if (SITE_FIELD[game.y * lv.grid.width + game.x] < 0) return way;
  const dx = WAY_DX[way];
  const dy = WAY_DY[way];
  const nears = (dx !== 0 && step_nears(game, lv, dx, 0) === 1) || (dy !== 0 && step_nears(game, lv, 0, dy) === 1);
  if (nears) return open_leg_way(game, lv, dx, dy, way);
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

// Whether the held bush lies in another place than the one he stands in and still has fruit: the line keeps it and points back to it.
export function left_fruit_far(game) {
  const her = game.her;
  if (her.fruit_bush < 0 || her.fruit_cell < 0 || her.fruit_cell === game.cell) return 0;
  return game_place(game, her.fruit_cell).bare[her.fruit_bush] ? 0 : 1;
}

// The bush he is led to: the held one, else the nearest with fruit (nearest_stand). Fills his walking field in SITE_FIELD. -1 for none.
function fruit_stand(game, lv) {
  sites_field(lv, game.x, game.y, null, SITE_FIELD);
  const held = held_stand(game, lv, SITE_FIELD);
  return held >= 0 ? held : nearest_stand(game, lv, SITE_FIELD);
}

// After a press: while the fruit line shows (`on`: status.mjs fruit_line_on) the bush he is led to is held to ONE bush, until he has its
// fruit, it has none, or it cannot be walked to; then the nearest is held. When the line does not show it lets go, so the hold starts at
// the nearest bush at the moment the line first shows. Over the place's edge the held bush stays held while he is in the ONE neighbouring
// place he stepped into (the tile he stepped in on is remembered, left_back_tile); a third place, or that tile out of reach, lets go.
// Run-time only (her.fruit_bush and fruit_in_*), no save field.
export function left_hold_fruit(game, lv, on) {
  if (!on || lv === null) {
    her_fruit_put(game.her, -1, -1);
    return;
  }
  if (left_fruit_far(game) && left_hold_far(game, lv)) return;
  const stand = fruit_stand(game, lv);
  her_fruit_put(game.her, stand < 0 ? -1 : game.cell, stand < 0 ? -1 : stand >> 2);
}

// Whether the held bush of another place stays held: the place he is in is the neighbour of the bush's place he stepped into (the first
// tile he stood on there is remembered on the first press), and he can still walk to that tile. Else the hold is let go (-1 -1).
function left_hold_far(game, lv) {
  const her = game.her;
  const next = game.cell - her.fruit_cell;
  if (her.fruit_in_cell < 0) {
    if (next !== 1 && next !== -1 && next !== MAP_W && next !== -MAP_W) return false;   // not the place next to the bush's: let go
    her_fruit_in_put(her, game.cell, game.x, game.y);
    return true;
  }
  if (her.fruit_in_cell !== game.cell) return false;   // a third place
  sites_field(lv, her.fruit_in_x, her.fruit_in_y, null, SITE_FIELD);
  return SITE_FIELD[game.y * lv.grid.width + game.x] >= 0;
}

// The held bush lies in the next place back: the line walks him to the tile he stepped in on (the way of the in-place rule), and from that
// tile the side over the edge, back toward the bush's place.
function far_feed_fruit(out, game, lv) {
  const her = game.her;
  const to = her.fruit_cell;
  const back = idle_way_of((to % MAP_W) - (game.cell % MAP_W), ((to / MAP_W) | 0) - ((game.cell / MAP_W) | 0));
  const walking = her.fruit_in_cell === game.cell && !(game.x === her.fruit_in_x && game.y === her.fruit_in_y);
  if (out.lcount[LEFT_FRUIT] === 0) out.left += 1;
  out.near = LEFT_FRUIT;
  out.way = walking ? ahead_way(game, lv, her.fruit_in_x, her.fruit_in_y, back) : back;
  return 1;
}

// A Loika is met and not fed and his hand is empty: the bar and the top line name the bush he is led to (the held one, else the nearest
// with fruit that he can walk to, in sight or not: a tile still under the veil does not hide it). The way is the side of the tile a few
// steps ahead on the walk, so water or rock between never points him at a shore: `out.left` counts it, `out.near` is fruit and `out.way`
// the side ("close by" only where the walk has no step left). Returns 1 when it named a bush; no bush to walk to: 0, and nothing changed.
export function left_feed_fruit(out, game, lv) {
  if (left_fruit_far(game)) return far_feed_fruit(out, game, lv);
  const stand = fruit_stand(game, lv);
  if (stand < 0) return 0;
  if (out.lcount[LEFT_FRUIT] === 0) out.left += 1;   // fruit in sight is counted already
  out.near = LEFT_FRUIT;
  const bush = stand >> 2;
  const side = stand & 3;
  const bx = lv.feat_x[bush];
  const by = lv.feat_y[bush];
  const fallback = SIDE_WAY[side ^ 1];   // only reached on the stand: the bush lies on the side opposite the stand's
  out.way = ahead_way(game, lv, bx + SIDE_DX[side], by + SIDE_DY[side], fallback);
  return 1;
}

// ---- The stone the fed line names before her bed: a stone that gives today (charged or warm) he knows of, that a walk reaches, with room
// in the hold for its Energy, and light before dusk for the walk to it, the walk from it to her bed and a quarter more.

// Whether the stone at `slot` gives today and he knows of it: its tile is seen, or the Probe's sweep read the place and named this kind.
function line_offered(game, lv, here, slot) {
  const kind = stones_left(game, lv, slot);
  if (kind === 0) return 0;
  if (seen_is_seen(game, lv, lv.feat_x[slot], lv.feat_y[slot])) return kind;
  if ((here.signs & SWEEP_BOLT) !== 0) return kind === LEFT_CHARGE ? kind : 0;
  return (here.signs & SWEEP_WARM) !== 0 && kind === LEFT_WARM ? kind : 0;
}

// The tile (x, y) is in the place and no creature of it stands there now (a hiding one lets him on): a step onto it is never refused.
function line_free(here, lv, x, y) {
  if (x < 0 || y < 0 || x >= lv.grid.width || y >= lv.grid.height) return false;
  for (let i = 0; i < here.cr_n; i++) if (here.cr_hide[i] === 0 && here.cr_x[i] === x && here.cr_y[i] === y) return false;
  return true;
}

// With SITE_FIELD his walking field: the free tile beside a stone that gives which he walks to soonest (stand_dist: as the fruit line reads
// a bush's), as stone * 4 + side; -1 when none can be walked to.
function line_stand(game, lv, here) {
  let best = -1;
  let best_dist = -1;
  for (let slot = 0; slot < lv.feat_n; slot++) {
    if (lv.feat_kind[slot] !== FEAT_STONE || line_offered(game, lv, here, slot) === 0) continue;
    for (let side = 0; side < 4; side++) {
      const dist = stand_dist(lv, SITE_FIELD, slot, side);
      if (dist < 0 || (best_dist >= 0 && dist >= best_dist)) continue;
      if (!line_free(here, lv, lv.feat_x[slot] + SIDE_DX[side], lv.feat_y[slot] + SIDE_DY[side])) continue;
      best = slot * 4 + side;
      best_dist = dist;
    }
  }
  return best;
}

// Where creatures hold a passage the side of the stone line flips as they shift. When he is back on the tile he stood on two presses
// ago and the line gives the side it gave there, after a different one between (it has sent him back and forth), the line is off for the
// rest of that day in that place and her bed's line stands. `line_turned_back` is 1 from that press on. It reads the tile and the side of
// the last presses (one press is one light spent), newest first; a new place, a new day or a lower light (a new game) starts it again.
let line_cell = -1;
let line_day = -1;
let line_spent = -1;
let line_now = -1;
let line_now_tile = -1;
let line_last = -1;
let line_last_tile = -1;
let line_older = -1;
let line_older_tile = -1;
let line_off = 0;

function line_turned_back(game, side, width) {
  const tile = game.y * width + game.x;
  if (game.cell !== line_cell || game.days !== line_day || game.spent < line_spent) {
    line_last = -1;
    line_older = -1;
    line_off = 0;
  } else if (game.spent > line_spent) {
    line_older = line_last;
    line_older_tile = line_last_tile;
    line_last = line_now;
    line_last_tile = line_now_tile;
  }
  line_cell = game.cell;
  line_day = game.days;
  line_spent = game.spent;
  line_now = side;
  line_now_tile = tile;
  if (line_older >= 0 && line_last !== line_older && side === line_older && tile === line_older_tile) line_off = 1;
  return line_off;
}

// The fed line (the caller has checked she is fed, it is day, the line is her bed's and the hold has room for Energy): the kind of the
// stone it names first (LEFT_CHARGE or LEFT_WARM) with out.goal_way its side, the side of his first step round water or a wall as her
// bed's is, else 0 and out as it was.
export function left_stone_line(out, game, lv, id) {
  const bed = bed_kept(game, id);
  if (bed < 0 || game.her.keep_cell[id] !== game.cell) return 0;
  const width = lv.grid.width;
  sites_field(lv, game.x, game.y, null, SITE_FIELD);
  const stand = line_stand(game, lv, game_here(game));
  if (stand < 0) return 0;
  const slot = stand >> 2;
  const x = lv.feat_x[slot] + SIDE_DX[stand & 3];
  const y = lv.feat_y[slot] + SIDE_DY[stand & 3];
  sites_field(lv, x, y, null, SITE_FIELD);   // the walk from him to the tile beside the stone (a ledge may forbid it)
  const to = SITE_FIELD[game.y * width + game.x];
  sites_field(lv, bed & 255, bed >> 8, null, SITE_FIELD);   // and from there to her bed
  const from = SITE_FIELD[y * width + x];
  // still the clear day (0: the light before dusk) when he has walked both and a quarter more
  if (Math.min(to, from) < 0 || day_level(game.spent + Math.ceil((to + from) * 1.25)) !== 0) return 0;
  const beside = x === game.x && y === game.y;   // he stands where he takes it from: the line gives the stone's own side to face it by
  const aim_x = beside ? lv.feat_x[slot] : x;
  const aim_y = beside ? lv.feat_y[slot] : y;
  const way = finds_way_of(aim_x - game.x, aim_y - game.y);
  const side = beside ? way : left_way_round(game, lv, x, y, way);
  if (line_turned_back(game, side, width) === 1) return 0;   // the line has turned back: her bed's line stands
  out.goal_way = side;
  return stones_left(game, lv, slot);
}

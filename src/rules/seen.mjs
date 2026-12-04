// The veil: what the explorer has seen of the place. Walking lifts it in a short flood round him (through open ground, stopping at the
// first blocking tile); a Call lifts a round of CALL_R tiles and the thin gaps just outside it. Whatever is lifted stays lifted. As the
// reference's logic/seen.mjs, in whole numbers: a squared distance against a limit, no square roots. Writes only through state/
// (game_seen_lift, game_set_walked); reads the level record of state/level.mjs.
import { level_walks } from '../state/level.mjs';
import {
  PLACE_MAX_W, PLACE_MAX_H, CALL_R, CALL_GAP_DEEP, WALK_D2, WALK_D2_HIGH, EXPLORED_PERCENT, EDGE_M, DIR_DX, DIR_DY, DIR_COUNT,
} from '../data/walk.mjs';
import { MAP_W, MAP_H } from '../data/expedition.mjs';
import { game_seen_lift, game_seen_at, game_set_walked, game_here, game_place } from '../state/game.mjs';

// Scratch the lifts use, fixed in size as a C static would be.
const SCRATCH_N = PLACE_MAX_W * PLACE_MAX_H;
const queue_x = new Int16Array(SCRATCH_N);
const queue_y = new Int16Array(SCRATCH_N);
const marked = new Uint8Array(SCRATCH_N);

// The reference's isSeen for a tile of the place: lifted, or a tile no Call could ever reach (shown plainly). Off the place is not seen.
export function seen_is_seen(game, lv, x, y) {
  return seen_is_seen_in(game, game.slot, lv, x, y);
}

// The same for the place `slot` (its level lv), which may be one he has left: the lead of the check button looks at the places behind him.
export function seen_is_seen_in(game, slot, lv, x, y) {
  if (x < 0 || y < 0 || x >= lv.grid.w || y >= lv.grid.h) return 0;
  return ((game_place(game, slot).seen[y] >>> x) & 1) | (lv.veilable[y * lv.grid.w + x] ^ 1);
}

// The flood: from (px, py) through tiles within WALK_D2, lifting each; a blocking tile is lifted but nothing behind it (the start tile
// expands whatever it is).
export function seen_walk_lift(game, lv, px, py) {
  const grid = lv.grid;
  // height lets you see further: raised land lifts six tiles round (the reference's WALK_R_HIGH)
  const limit = grid.raised[py * grid.w + px] ? WALK_D2_HIGH : WALK_D2;
  marked.fill(0);
  let head = 0;
  let tail = 0;
  let lifted = 0;
  queue_x[tail] = px;
  queue_y[tail] = py;
  tail += 1;
  marked[py * grid.w + px] = 1;
  while (head < tail) {
    const x = queue_x[head];
    const y = queue_y[head];
    lifted += game_seen_lift(game, x, y);
    if (head > 0 && !level_walks(lv, y * grid.w + x)) { head += 1; continue; }
    head += 1;
    for (let direction = 0; direction < DIR_COUNT; direction++) {
      const nx = x + DIR_DX[direction];
      const ny = y + DIR_DY[direction];
      if (nx < 0 || ny < 0 || nx >= grid.w || ny >= grid.h || marked[ny * grid.w + nx]) continue;
      if ((nx - px) * (nx - px) + (ny - py) * (ny - py) > limit) continue;
      marked[ny * grid.w + nx] = 1;
      queue_x[tail] = nx;
      queue_y[tail] = ny;
      tail += 1;
    }
  }
  return lifted;
}

// floor(a / sqrt(d2) + 1 / 2), the reference's Math.round(a / d) for a whole a and d = sqrt(d2), by comparing squares: the greatest n with
// (2n - 1) * sqrt(d2) <= 2a.
export function seen_round_div_sqrt(numerator, d2) {
  const doubled = 2 * numerator;
  for (let root = 5; root >= -5; root--) {
    const odd = 2 * root - 1;
    let ok;
    if (odd < 0 && doubled >= 0) ok = 1;
    else if (odd >= 0 && doubled < 0) ok = 0;
    else if (odd >= 0) ok = odd * odd * d2 <= doubled * doubled ? 1 : 0;
    else ok = odd * odd * d2 >= doubled * doubled ? 1 : 0;
    if (ok) return root;
  }
  return -5;
}

// Whether seen land lies within CALL_GAP_DEEP tiles straight behind (x, y), outward from the centre (cx, cy).
function gap_has_land_behind(game, grid, x, y, cx, cy) {
  const d2 = (x - cx) * (x - cx) + (y - cy) * (y - cy);
  for (let k = 1; k <= CALL_GAP_DEEP; k++) {
    const bx = x + seen_round_div_sqrt((x - cx) * k, d2);
    const by = y + seen_round_div_sqrt((y - cy) * k, d2);
    if (bx >= 0 && by >= 0 && bx < grid.w && by < grid.h && game_seen_at(game, bx, by)) return 1;
  }
  return 0;
}

// A Call from (cx, cy): the round, then the gaps just past it that have seen land right behind them (judged on the round alone, lifted
// together). Returns the tiles newly lifted. r is the Call's reach in tiles (CALL_R by day; the night's is shorter): a tile lifts when its
// squared distance is within r * r + r, the gaps lie from there to r * r + 7 * r + 12.
export function seen_call_lift(game, lv, cx, cy, radius = CALL_R) {
  const grid = lv.grid;
  let lifted = 0;
  const round_d2 = radius * radius + radius;
  for (let y = Math.max(0, cy - radius); y <= Math.min(grid.h - 1, cy + radius); y++) {
    for (let x = Math.max(0, cx - radius); x <= Math.min(grid.w - 1, cx + radius); x++) {
      if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= round_d2) lifted += game_seen_lift(game, x, y);
    }
  }
  marked.fill(0);
  const reach = radius + 3;
  const gap_min = round_d2 + 1;
  const gap_max = radius * radius + 7 * radius + 12;
  for (let y = Math.max(0, cy - reach); y <= Math.min(grid.h - 1, cy + reach); y++) {
    for (let x = Math.max(0, cx - reach); x <= Math.min(grid.w - 1, cx + reach); x++) {
      const d2 = (x - cx) * (x - cx) + (y - cy) * (y - cy);
      if (d2 < gap_min || d2 > gap_max || game_seen_at(game, x, y)) continue;
      if (gap_has_land_behind(game, grid, x, y, cx, cy)) marked[y * grid.w + x] = 1;
    }
  }
  for (let i = 0; i < grid.w * grid.h; i++) if (marked[i]) lifted += game_seen_lift(game, i % grid.w, (i / grid.w) | 0);
  return lifted;
}

// A strike's flash: the square of tiles within r of (cx, cy), lifted whole (the reference's liftSquare, index.html :1458). Returns the
// tiles newly lifted.
export function seen_square_lift(game, lv, cx, cy, radius) {
  const grid = lv.grid;
  let lifted = 0;
  for (let y = Math.max(0, cy - radius); y <= Math.min(grid.h - 1, cy + radius); y++) {
    for (let x = Math.max(0, cx - radius); x <= Math.min(grid.w - 1, cx + radius); x++) lifted += game_seen_lift(game, x, y);
  }
  return lifted;
}

// A named Loika's tell: the tiles on the line from (ax, ay) to (bx, by) are lifted (the reference's liftLine). n is the larger of the two
// distances; the tile at step i is each end's share rounded to the
// nearest, a half upward: floor((2 * (a * n + (b - a) * i) + n) / (2 * n)) on each axis, the same tiles as the reference's Math.round for
// every pair. Both ends are tiles of the place. Returns the tiles newly lifted.
export function seen_line_lift(game, ax, ay, bx, by) {
  const span = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
  if (span === 0) return game_seen_lift(game, ax, ay);
  let lifted = 0;
  for (let i = 0; i <= span; i++) {
    const x = Math.floor((2 * (ax * span + (bx - ax) * i) + span) / (2 * span));
    const y = Math.floor((2 * (ay * span + (by - ay) * i) + span) / (2 * span));
    lifted += game_seen_lift(game, x, y);
  }
  return lifted;
}

// The reference's liftedAt for a tile off the place: the tile of the place next door at the same distance from the edge (its own rows),
// lifted when that place has it lifted. Off the map: under the veil.
export function seen_next_door(game, lv, x, y) {
  const dx = x < 0 ? -1 : x >= lv.grid.w ? 1 : 0;
  const dy = y < 0 ? -1 : y >= lv.grid.h ? 1 : 0;
  const cx = (game.cell % MAP_W) + dx;
  const cy = ((game.cell / MAP_W) | 0) + dy;
  const nx = x - dx * lv.grid.w;
  const ny = y - dy * lv.grid.h;
  if (cx < 0 || cy < 0 || cx >= MAP_W || cy >= MAP_H || nx < 0 || ny < 0 || nx >= PLACE_MAX_W || ny >= PLACE_MAX_H) return 0;
  return (game.place[cy * MAP_W + cx].seen[ny] >>> nx) & 1;
}

// The veil as the picture reads it: 1 where a tile is under the veil, over the place and EDGE_M tiles round it (off the place it is lifted
// only where the place next door has that tile lifted). far is (w + 2 * EDGE_M) * (h + 2 * EDGE_M) numbers, row by row.
export function seen_far_fill(game, lv, far) {
  const mw = lv.grid.w + 2 * EDGE_M;
  const mh = lv.grid.h + 2 * EDGE_M;
  for (let y = 0; y < mh; y++) {
    for (let x = 0; x < mw; x++) {
      const tx = x - EDGE_M;
      const ty = y - EDGE_M;
      const off = tx < 0 || ty < 0 || tx >= lv.grid.w || ty >= lv.grid.h;
      far[y * mw + x] = (off ? seen_next_door(game, lv, tx, ty) : seen_is_seen(game, lv, tx, ty)) ^ 1;
    }
  }
}

// The place is explored once EXPLORED_PERCENT of its walkable ground is seen. Checked after every lift; once set it stays.
export function seen_check_walked(game, lv) {
  if (game_here(game).walked) return;
  const grid = lv.grid;
  let span = 0;
  for (let i = 0; i < grid.w * grid.h; i++) if (grid.reach[i] && game_seen_at(game, i % grid.w, (i / grid.w) | 0)) span += 1;
  if (lv.walk_n === 0 || span * 100 < lv.walk_n * EXPLORED_PERCENT) return;
  game_set_walked(game, 1);
}

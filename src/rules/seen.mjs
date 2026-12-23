// The veil: what the explorer has seen of the place. Walking lifts it in a short flood round him (through open ground, stopping at the
// first blocking tile); a Call lifts a round of CALL_R tiles and the thin gaps just outside it. Whatever is lifted stays lifted. As the
// reference's logic/seen.mjs, in whole numbers: a squared distance against a limit, no square roots. Writes only through state/
// (game_seen_lift, game_set_walked); reads the level record of state/level.mjs.
import { cheb } from './cheb.mjs';
import { grid_holds } from '../state/grid.mjs';
import { level_walks } from '../state/level.mjs';
import {
  PLACE_MAX_W, PLACE_MAX_H, CALL_R, CALL_GAP_DEEP, WALK_D2, WALK_D2_HIGH, EXPLORED_PERCENT, EDGE_M, DIR_DX, DIR_DY, DIR_COUNT, T_WATER,
} from '../data/walk.mjs';
import { FACE_ROWS } from '../data/round.mjs';
import { realm_cell_by } from '../state/realm.mjs';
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
  if (!grid_holds(lv.grid, x, y)) return 0;
  return ((game_place(game, slot).seen[y] >>> x) & 1) | (lv.veilable[y * lv.grid.width + x] ^ 1);
}

// The walk's flood while it runs: where it started, how far it goes (a squared distance) and how many tiles are queued.
const FLOOD = { px: 0, py: 0, limit: 0, tail: 0 };

// Queues the four neighbours of (x, y) that are in the place, not queued yet and within the flood's limit of where it started.
function walk_expand(lv, x, y) {
  const grid = lv.grid;
  for (let direction = 0; direction < DIR_COUNT; direction++) {
    const nx = x + DIR_DX[direction];
    const ny = y + DIR_DY[direction];
    if (!grid_holds(grid, nx, ny) || marked[ny * grid.width + nx]) continue;
    if ((nx - FLOOD.px) * (nx - FLOOD.px) + (ny - FLOOD.py) * (ny - FLOOD.py) > FLOOD.limit) continue;
    marked[ny * grid.width + nx] = 1;
    queue_x[FLOOD.tail] = nx;
    queue_y[FLOOD.tail] = ny;
    FLOOD.tail += 1;
  }
}

// The flood: from (px, py) through tiles within WALK_D2, lifting each; a blocking tile is lifted but nothing behind it (the start tile
// expands whatever it is). Returns the tiles newly lifted.
export function seen_walk_lift(game, lv, px, py) {
  const grid = lv.grid;
  marked.fill(0);
  FLOOD.px = px;
  FLOOD.py = py;
  // height lets you see further: raised land lifts six tiles round (the reference's WALK_R_HIGH)
  FLOOD.limit = grid.raised[py * grid.width + px] ? WALK_D2_HIGH : WALK_D2;
  queue_x[0] = px;
  queue_y[0] = py;
  FLOOD.tail = 1;
  marked[py * grid.width + px] = 1;
  let lifted = 0;
  for (let head = 0; head < FLOOD.tail; head++) {
    const x = queue_x[head];
    const y = queue_y[head];
    lifted += game_seen_lift(game, x, y);
    if (head === 0 || level_walks(lv, y * grid.width + x)) walk_expand(lv, x, y);
  }
  return lifted;
}

// Whether the doubled numerator `doubled` is at least (2 * root - 1) * sqrt(d2), by comparing squares (`odd` is 2 * root - 1).
function root_fits(odd, doubled, d2) {
  if (odd < 0 && doubled >= 0) return 1;
  if (odd >= 0 && doubled < 0) return 0;
  const odd_square = odd * odd * d2;
  const doubled_square = doubled * doubled;
  return (odd >= 0 ? odd_square <= doubled_square : odd_square >= doubled_square) ? 1 : 0;
}

// floor(a / sqrt(d2) + 1 / 2), the reference's Math.round(a / d) for a whole a and d = sqrt(d2), by comparing squares: the greatest n with
// (2n - 1) * sqrt(d2) <= 2a.
export function seen_round_div_sqrt(numerator, d2) {
  for (let root = 5; root >= -5; root--) {
    if (root_fits(2 * root - 1, 2 * numerator, d2) === 1) return root;
  }
  return -5;
}

// Whether seen land lies within CALL_GAP_DEEP tiles straight behind (x, y), outward from the centre of the Call.
function gap_has_land_behind(game, grid, x, y, centre) {
  const d2 = (x - centre.x) * (x - centre.x) + (y - centre.y) * (y - centre.y);
  for (let k = 1; k <= CALL_GAP_DEEP; k++) {
    const bx = x + seen_round_div_sqrt((x - centre.x) * k, d2);
    const by = y + seen_round_div_sqrt((y - centre.y) * k, d2);
    if (grid_holds(grid, bx, by) && game_seen_at(game, bx, by)) return 1;
  }
  return 0;
}

// The round of a Call: every tile within r * r + r of the centre lifts. Returns the tiles newly lifted.
function call_round_lift(game, lv, centre, radius) {
  const round_d2 = radius * radius + radius;
  let lifted = 0;
  for (let y = Math.max(0, centre.y - radius); y <= Math.min(lv.grid.height - 1, centre.y + radius); y++) {
    for (let x = Math.max(0, centre.x - radius); x <= Math.min(lv.grid.width - 1, centre.x + radius); x++) {
      if ((x - centre.x) * (x - centre.x) + (y - centre.y) * (y - centre.y) <= round_d2) lifted += game_seen_lift(game, x, y);
    }
  }
  return lifted;
}

// Marks the gaps just past the round (from r * r + r + 1 to r * r + 7 * r + 12) that have seen land right behind them, judged on the round
// alone: the lifts wait for the caller so that one gap does not open another.
function call_gaps_mark(game, lv, centre, radius) {
  const grid = lv.grid;
  const reach = radius + 3;
  const gap_min = radius * radius + radius + 1;
  const gap_max = radius * radius + 7 * radius + 12;
  marked.fill(0);
  for (let y = Math.max(0, centre.y - reach); y <= Math.min(grid.height - 1, centre.y + reach); y++) {
    for (let x = Math.max(0, centre.x - reach); x <= Math.min(grid.width - 1, centre.x + reach); x++) {
      const d2 = (x - centre.x) * (x - centre.x) + (y - centre.y) * (y - centre.y);
      if (d2 < gap_min || d2 > gap_max || game_seen_at(game, x, y)) continue;
      if (gap_has_land_behind(game, grid, x, y, centre)) marked[y * grid.width + x] = 1;
    }
  }
}

// A Call from (cx, cy): the round, then the gaps just past it that have seen land right behind them (judged on the round alone, lifted
// together). Returns the tiles newly lifted. r is the Call's reach in tiles (CALL_R by day; the night's is shorter): a tile lifts when its
// squared distance is within r * r + r, the gaps lie from there to r * r + 7 * r + 12.
export function seen_call_lift(game, lv, cx, cy, radius = CALL_R) {
  const centre = { x: cx, y: cy };
  let lifted = call_round_lift(game, lv, centre, radius);
  call_gaps_mark(game, lv, centre, radius);
  const width = lv.grid.width;
  for (let i = 0; i < width * lv.grid.height; i++) if (marked[i]) lifted += game_seen_lift(game, i % width, (i / width) | 0);
  return lifted;
}

// A strike's flash: the square of tiles within r of (cx, cy), lifted whole (the reference's liftSquare, index.html
// :1458). Returns the tiles newly lifted.
export function seen_square_lift(game, lv, cx, cy, radius) {
  const grid = lv.grid;
  let lifted = 0;
  for (let y = Math.max(0, cy - radius); y <= Math.min(grid.height - 1, cy + radius); y++) {
    for (let x = Math.max(0, cx - radius); x <= Math.min(grid.width - 1, cx + radius); x++) lifted += game_seen_lift(game, x, y);
  }
  return lifted;
}

// A named Loika's tell: the tiles on the line from (ax, ay) to (bx, by) are lifted (the reference's liftLine). n is the larger of the two
// distances; the tile at step i is each end's share rounded to the
// nearest, a half upward: floor((2 * (a * n + (b - a) * i) + n) / (2 * n)) on each axis, the same tiles as the reference's Math.round for
// every pair. Both ends are tiles of the place. Returns the tiles newly lifted.
export function seen_line_lift(game, ax, ay, bx, by) {
  const span = cheb(ax, ay, bx, by);
  if (span === 0) return game_seen_lift(game, ax, ay);
  let lifted = 0;
  for (let i = 0; i <= span; i++) {
    const x = Math.floor((2 * (ax * span + (bx - ax) * i) + span) / (2 * span));
    const y = Math.floor((2 * (ay * span + (by - ay) * i) + span) / (2 * span));
    lifted += game_seen_lift(game, x, y);
  }
  return lifted;
}

// Which side of the place a coordinate is off: -1 before it, 1 past `size`, 0 in it.
function side_off(coordinate, size) {
  if (coordinate < 0) return -1;
  return coordinate >= size ? 1 : 0;
}

// The reference's liftedAt for a tile off the place: the tile of the place next door at the same distance from the edge (its own rows),
// lifted when that place has it lifted. Off the map: under the veil.
export function seen_next_door(game, lv, x, y) {
  const dx = side_off(x, lv.grid.width);
  const dy = side_off(y, lv.grid.height);
  const beside = realm_cell_by(game.cell, dx, dy);
  if (beside < 0) return 0;
  const nx = x - dx * lv.grid.width;
  const ny = y - dy * lv.grid.height;
  if (nx < 0 || ny < 0 || nx >= PLACE_MAX_W || ny >= PLACE_MAX_H) return 0;
  return (game.place[beside].seen[ny] >>> nx) & 1;
}

// Is tile i rock of a face: steep, or water right under steep rock, which the picture paints as the face's last row.
function seen_is_face(grid, i) {
  return grid.steep[i] !== 0 || (grid.tiles[i] === T_WATER && grid.steep[i - grid.width] > 0);
}

// The first row at or under top of column x that is no face.
function seen_steep_end(grid, x, top) {
  let end = top;
  while (end < grid.height && seen_is_face(grid, end * grid.width + x)) end++;
  return end;
}

// The rock rows of a wall as the picture reads their veil: each column's run of rock tiles under a raised lip, with ground below it, shares
// one answer, under the veil only when both the lip tile above the run and the ground tile at its foot are. far is the fill of
// seen_far_fill (mw numbers a row, EDGE_M tiles round the place). A dug way is cut in the wall, so it stands in it too.
function seen_walls_fill(game, lv, far) {
  const { width, height, steep, raised } = lv.grid;
  for (let i = width; i < width * height; i++) {
    if (steep[i] === 0 || steep[i - width] !== 0 || raised[i - width] !== 1) continue;
    const x = i % width;
    const top = (i / width) | 0;
    const end = seen_steep_end(lv.grid, x, top);
    if (end === height) continue;
    const veiled = (seen_is_seen(game, lv, x, top - 1) | seen_is_seen(game, lv, x, end)) ^ 1;
    for (let y = top; y < end; y++) far[(y + EDGE_M) * (width + 2 * EDGE_M) + x + EDGE_M] = veiled;
  }
}

// An open way up is part of the wall as the picture draws it: each of its two columns shares the answer of the rock beside it, the lip row
// above and the ground at the foot, as a face column does (the way in it is no box).
function seen_gaps_fill(game, lv, far) {
  const { width } = lv.grid;
  for (let k = 0; k < lv.gap_n; k++) {
    const lip = lv.gap_y[k];
    const foot = lip + FACE_ROWS + 1;
    if (foot >= lv.grid.height) continue;
    for (let x = lv.gap_x[k]; x < lv.gap_x[k] + 2; x++) {
      const veiled = (seen_is_seen(game, lv, x, lip) | seen_is_seen(game, lv, x, foot)) ^ 1;
      for (let y = lip + 1; y < foot; y++) far[(y + EDGE_M) * (width + 2 * EDGE_M) + x + EDGE_M] = veiled;
    }
  }
}

// A hole in a face: unseen columns with shown columns on both sides of the same face are shown; only the end of a face can lie under the
// veil. This shuts one run of face columns [from, to) of a row of far starting at base.
function seen_hole_shut(far, base, from, to) {
  let first = to;
  let last = -1;
  for (let x = from; x < to; x++) {
    if (far[base + x] !== 0) continue;
    if (first === to) first = x;
    last = x;
  }
  for (let x = first; x < last; x++) far[base + x] = 0;
}

// The first column at or after x of the row starting at base that is no face.
function seen_steep_row_end(grid, base, x) {
  let end = x;
  while (end < grid.width && seen_is_face(grid, base + end)) end++;
  return end;
}

// A face is a run of steep tiles along one row; far as in seen_walls_fill.
function seen_walls_close(lv, far) {
  const { width, height } = lv.grid;
  const mw = width + 2 * EDGE_M;
  for (let y = 0; y < height; y++) {
    let x = 0;
    while (x < width) {
      const end = seen_steep_row_end(lv.grid, y * width, x);
      if (end > x) seen_hole_shut(far, (y + EDGE_M) * mw + EDGE_M, x, end);
      x = end + 1;
    }
  }
}

// The veil as the picture reads it: 1 where a tile is under the veil, over the place and EDGE_M tiles round it (off the place it is lifted
// only where the place next door has that tile lifted). far is (w + 2 * EDGE_M) * (h + 2 * EDGE_M) numbers, row by row.
export function seen_far_fill(game, lv, far) {
  const mw = lv.grid.width + 2 * EDGE_M;
  const mh = lv.grid.height + 2 * EDGE_M;
  for (let y = 0; y < mh; y++) {
    for (let x = 0; x < mw; x++) {
      const tx = x - EDGE_M;
      const ty = y - EDGE_M;
      const off = !grid_holds(lv.grid, tx, ty);
      far[y * mw + x] = (off ? seen_next_door(game, lv, tx, ty) : seen_is_seen(game, lv, tx, ty)) ^ 1;
    }
  }
  seen_walls_fill(game, lv, far);
  seen_gaps_fill(game, lv, far);
  seen_walls_close(lv, far);
}

// The place is explored once EXPLORED_PERCENT of its walkable ground is seen. Checked after every lift; once set it stays.
export function seen_check_walked(game, lv) {
  if (game_here(game).walked) return;
  const grid = lv.grid;
  let span = 0;
  const width = grid.width;
  for (let i = 0; i < width * grid.height; i++) if (grid.reach[i] && game_seen_at(game, i % width, (i / width) | 0)) span += 1;
  if (lv.walk_n === 0 || span * 100 < lv.walk_n * EXPLORED_PERCENT) return;
  game_set_walked(game, 1);
}

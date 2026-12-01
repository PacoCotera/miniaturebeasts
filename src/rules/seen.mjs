// The veil: what the explorer has seen of the place. Walking lifts it in a short flood round him (through open ground, stopping at the first blocking tile); a Call lifts a round of CALL_R tiles
// and the thin gaps just outside it. Whatever is lifted stays lifted. As the reference's logic/seen.mjs, in whole numbers: a squared distance against a limit, no square roots.
// Writes only through state/ (game_seen_lift, game_set_walked); reads the level record of store/level.mjs.
import {
  PLACE_MAX_W, PLACE_MAX_H, CALL_R, CALL_D2, CALL_GAP_MIN_D2, CALL_GAP_MAX_D2, CALL_GAP_DEEP, WALK_D2, EXPLORED_PERCENT, EDGE_M, DIR_DX, DIR_DY, DIR_COUNT,
} from '../data/walk.mjs';
import { game_seen_lift, game_seen_at, game_set_walked } from '../state/game.mjs';

// Scratch the lifts use, fixed in size as a C static would be.
const SCRATCH_N = PLACE_MAX_W * PLACE_MAX_H;
const queue_x = new Int16Array(SCRATCH_N);
const queue_y = new Int16Array(SCRATCH_N);
const marked = new Uint8Array(SCRATCH_N);

// The reference's isSeen for a tile of the place: lifted, or a tile no Call could ever reach (shown plainly). Off the place is not seen.
export function seen_is_seen(g, lv, x, y) {
  if (x < 0 || y < 0 || x >= lv.grid.w || y >= lv.grid.h) return 0;
  return game_seen_at(g, x, y) | (lv.veilable[y * lv.grid.w + x] ^ 1);
}

// The flood: from (px, py) through tiles within WALK_D2, lifting each; a blocking tile is lifted but nothing behind it (the start tile expands whatever it is).
export function seen_walk_lift(g, lv, px, py) {
  const grid = lv.grid;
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
    lifted += game_seen_lift(g, x, y);
    if (head > 0 && lv.blocked[grid.tiles[y * grid.w + x]]) { head += 1; continue; }
    head += 1;
    for (let d = 0; d < DIR_COUNT; d++) {
      const nx = x + DIR_DX[d];
      const ny = y + DIR_DY[d];
      if (nx < 0 || ny < 0 || nx >= grid.w || ny >= grid.h || marked[ny * grid.w + nx]) continue;
      if ((nx - px) * (nx - px) + (ny - py) * (ny - py) > WALK_D2) continue;
      marked[ny * grid.w + nx] = 1;
      queue_x[tail] = nx;
      queue_y[tail] = ny;
      tail += 1;
    }
  }
  return lifted;
}

// floor(a / sqrt(d2) + 1 / 2), the reference's Math.round(a / d) for a whole a and d = sqrt(d2), by comparing squares: the greatest n with (2n - 1) * sqrt(d2) <= 2a.
export function seen_round_div_sqrt(a, d2) {
  const t = 2 * a;
  for (let n = 5; n >= -5; n--) {
    const s = 2 * n - 1;
    let ok;
    if (s < 0 && t >= 0) ok = 1;
    else if (s >= 0 && t < 0) ok = 0;
    else if (s >= 0) ok = s * s * d2 <= t * t ? 1 : 0;
    else ok = s * s * d2 >= t * t ? 1 : 0;
    if (ok) return n;
  }
  return -5;
}

// Whether seen land lies within CALL_GAP_DEEP tiles straight behind (x, y), outward from the centre (cx, cy).
function gap_has_land_behind(g, grid, x, y, cx, cy) {
  const d2 = (x - cx) * (x - cx) + (y - cy) * (y - cy);
  for (let k = 1; k <= CALL_GAP_DEEP; k++) {
    const bx = x + seen_round_div_sqrt((x - cx) * k, d2);
    const by = y + seen_round_div_sqrt((y - cy) * k, d2);
    if (bx >= 0 && by >= 0 && bx < grid.w && by < grid.h && game_seen_at(g, bx, by)) return 1;
  }
  return 0;
}

// A Call from (cx, cy): the round, then the gaps just past it that have seen land right behind them (judged on the round alone, lifted together). Returns the tiles newly lifted.
export function seen_call_lift(g, lv, cx, cy) {
  const grid = lv.grid;
  let lifted = 0;
  for (let y = Math.max(0, cy - CALL_R); y <= Math.min(grid.h - 1, cy + CALL_R); y++) {
    for (let x = Math.max(0, cx - CALL_R); x <= Math.min(grid.w - 1, cx + CALL_R); x++) {
      if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= CALL_D2) lifted += game_seen_lift(g, x, y);
    }
  }
  marked.fill(0);
  const reach = CALL_R + 3;
  for (let y = Math.max(0, cy - reach); y <= Math.min(grid.h - 1, cy + reach); y++) {
    for (let x = Math.max(0, cx - reach); x <= Math.min(grid.w - 1, cx + reach); x++) {
      const d2 = (x - cx) * (x - cx) + (y - cy) * (y - cy);
      if (d2 < CALL_GAP_MIN_D2 || d2 > CALL_GAP_MAX_D2 || game_seen_at(g, x, y)) continue;
      if (gap_has_land_behind(g, grid, x, y, cx, cy)) marked[y * grid.w + x] = 1;
    }
  }
  for (let i = 0; i < grid.w * grid.h; i++) if (marked[i]) lifted += game_seen_lift(g, i % grid.w, (i / grid.w) | 0);
  return lifted;
}

// The veil as the picture reads it: 1 where a tile is under the veil, over the place and EDGE_M tiles round it (off the place is always under it). far is (w + 2 * EDGE_M) * (h + 2 * EDGE_M) numbers, row by row.
export function seen_far_fill(g, lv, far) {
  const mw = lv.grid.w + 2 * EDGE_M;
  const mh = lv.grid.h + 2 * EDGE_M;
  for (let y = 0; y < mh; y++) {
    for (let x = 0; x < mw; x++) far[y * mw + x] = seen_is_seen(g, lv, x - EDGE_M, y - EDGE_M) ^ 1;
  }
}

// The place is explored once EXPLORED_PERCENT of its walkable ground is seen. Checked after every lift; once set it stays.
export function seen_check_walked(g, lv) {
  if (g.walked) return;
  const grid = lv.grid;
  let n = 0;
  for (let i = 0; i < grid.w * grid.h; i++) if (grid.reach[i] && game_seen_at(g, i % grid.w, (i / grid.w) | 0)) n += 1;
  if (lv.walk_n === 0 || n * 100 < lv.walk_n * EXPLORED_PERCENT) return;
  game_set_walked(g, 1);
}

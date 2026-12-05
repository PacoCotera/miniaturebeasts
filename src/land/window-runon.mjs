// A trail's dead end runs on to the drawn edge of what it was cut back to
// (owner bug 161; the reference's block after topsOf in gen7/place.mjs
// windowOf, commit #831 after the pin f901589).
// The realm cuts a dead end on cell data, but the water and the trees are drawn a few tiles off the hub (and the passes shave them), so on
// the settled land the end is run on, a brush at a time in the arm's direction, to the nearest water or thicket tile ahead of it within
// RUNON_REACH tiles; a brush that would make an illegal 2 x 2 block is not laid, so the end stops at the nearest legal tile. No new piece.
//   land_win_run_on(win)   every dead end the trails of the window left (win.tips: its hub tile and the way the arm runs) is run on, in
//                          place on win.t; it reads win.top, so it comes after the tops
import { TV_DEEP, TV_WATER, TV_PATH, TV_GRASS, TV_CLIFF, TV_THICKET, land_block_ok } from './terrain-k.mjs';
import { RUNON_REACH, RUNON_CANDS } from './window-k.mjs';

function is_wet(tile) {
  return tile === TV_WATER || tile === TV_DEEP || tile === TV_THICKET;
}

function is_bad(tile) {
  return is_wet(tile) || tile === TV_CLIFF;
}

// The 2 x 2 blocks, of the nine round the brush at (x, y), that are not legal.
function blocks_bad(win, x, y) {
  const { t: terrain, W: cols, H: rows, vals } = win;
  let bad = 0;
  for (let by = y - 1; by <= y + 1; by++) {
    for (let bx = x - 1; bx <= x + 1; bx++) {
      if (bx < 0 || by < 0 || bx + 1 >= cols || by + 1 >= rows) continue;
      vals[0] = terrain[by * cols + bx];
      vals[1] = terrain[by * cols + bx + 1];
      vals[2] = terrain[(by + 1) * cols + bx];
      vals[3] = terrain[(by + 1) * cols + bx + 1];
      if (!land_block_ok(vals, 4)) bad++;
    }
  }
  return bad;
}

// 1 when the brush at (x, y) lies within a tile of (tx, ty), side by side.
function touches(x, y, tx, ty) {
  for (let dy = 0; dy <= 1; dy++) {
    for (let dx = 0; dx <= 1; dx++) if (Math.abs(x + dx - tx) + Math.abs(y + dy - ty) <= 1) return true;
  }
  return false;
}

// 1 when a tile of the brush at (x, y) is water, thicket, cliff or a top.
function brush_blocked(win, x, y) {
  const { t: terrain, top, W: cols } = win;
  for (let dy = 0; dy <= 1; dy++) {
    for (let dx = 0; dx <= 1; dx++) {
      const tile = (y + dy) * cols + x + dx;
      if (is_bad(terrain[tile]) || top[tile]) return true;
    }
  }
  return false;
}

function undo_set(win, tile, ground) {
  const run = win.ro;
  run.uk[run.un] = tile;
  run.uv[run.un++] = win.t[tile];
  win.t[tile] = ground;
}

// Path meets grass only: a litter, scrub, sand or dry tile beside the brush (never water, thicket, cliff or a top) gives way to grass.
function brush_grass(win, x, y) {
  const { t: terrain, top, W: cols } = win;
  for (let yy = y - 1; yy <= y + 2; yy++) {
    for (let xx = x - 1; xx <= x + 2; xx++) {
      const tile = yy * cols + xx;
      if (terrain[tile] !== TV_PATH && terrain[tile] !== TV_GRASS && !is_bad(terrain[tile]) && !top[tile]) undo_set(win, tile, TV_GRASS);
    }
  }
}

// Lays a brush at (x, y) unless it meets water, thicket, cliff or a top, or makes an illegal 2 x 2 block; answers 1 when laid.
function brush_try(win, x, y) {
  const { W: cols, H: rows, ro: run } = win;
  if (x < 2 || y < 2 || x + 3 >= cols || y + 3 >= rows || brush_blocked(win, x, y)) return 0;
  const before = blocks_bad(win, x, y);
  run.un = 0;
  for (let dy = 0; dy <= 1; dy++) {
    for (let dx = 0; dx <= 1; dx++) undo_set(win, (y + dy) * cols + x + dx, TV_PATH);
  }
  brush_grass(win, x, y);
  if (blocks_bad(win, x, y) <= before) return 1;
  for (let i = run.un - 1; i >= 0; i--) win.t[run.uk[i]] = run.uv[i];
  return 0;
}

// The next brush towards (tx, ty) from (x, y): straight on, else a row (or a column) to either side of the line, so the end jogs round a
// ragged edge. Answers 1 with the brush in win.ro.sx, sy.
function brush_step(win, tx, ty) {
  const run = win.ro;
  const x = run.cx;
  const y = run.cy;
  const horiz = Math.abs(tx - x) >= Math.abs(ty - y);
  const nx = x + (horiz ? Math.sign(tx - x) : 0);
  const ny = y + (horiz ? 0 : Math.sign(ty - y));
  for (let side = 0; side < 3; side++) {
    const shift = side === 0 ? 0 : side === 1 ? -1 : 1;
    run.sx = horiz ? nx : nx + shift;
    run.sy = horiz ? ny + shift : ny;
    if (brush_try(win, run.sx, run.sy)) return 1;
  }
  return 0;
}

// Runs from (jx, jy) towards the target; answers the brushes laid.
function run_to(win, jx, jy, tx, ty) {
  const run = win.ro;
  let laid = 0;
  run.cx = jx;
  run.cy = jy;
  for (let step = 0; step < 2 * RUNON_REACH + 2 && !touches(run.cx, run.cy, tx, ty); step++) {
    if (!brush_step(win, tx, ty)) break;
    run.cx = run.sx;
    run.cy = run.sy;
    laid++;
  }
  return laid;
}

// 1 when the candidate (dist, x, y) comes before the kept entry at: nearer,
// then in a higher row, then in a column further west. The distance
// is kept squared: the reference orders by the straight distance, and two squares order as their roots do.
function cand_before(run, at, dist, x, y) {
  if (dist !== run.dist[at]) return dist < run.dist[at];
  if (y !== run.y[at]) return y < run.y[at];
  return x < run.x[at];
}

// Keeps the candidate (dist, x, y) among the nearest RUNON_CANDS.
function cand_keep(run, dist, x, y) {
  let at = run.count;
  while (at > 0 && cand_before(run, at - 1, dist, x, y)) at--;
  if (at >= RUNON_CANDS) return;
  const last = run.count < RUNON_CANDS ? run.count : RUNON_CANDS - 1;
  for (let k = last; k > at; k--) {
    run.dist[k] = run.dist[k - 1];
    run.x[k] = run.x[k - 1];
    run.y[k] = run.y[k - 1];
  }
  run.dist[at] = dist;
  run.x[at] = x;
  run.y[at] = y;
  if (run.count < RUNON_CANDS) run.count++;
}

// The water or thicket tiles ahead of the end (within the reach, more than 1.5 tiles off, within 60 degrees of the way the arm runs): the
// nearest into win.ro. The reference asks dot >= 0.5 * d * |dir| in doubles; no lattice vectors meet at exactly 60 degrees, so the
// squares of the lengths give the same answer.
function cands_find(win, tip) {
  const { t: terrain, W: cols, H: rows, ro: run } = win;
  const jx = win.tips.x[tip];
  const jy = win.tips.y[tip];
  const dirx = win.tips.dx[tip];
  const diry = win.tips.dy[tip];
  const dir2 = dirx * dirx + diry * diry || 1;
  run.count = 0;
  for (let y = Math.max(2, jy - RUNON_REACH); y <= Math.min(rows - 3, jy + RUNON_REACH); y++) {
    for (let x = Math.max(2, jx - RUNON_REACH); x <= Math.min(cols - 3, jx + RUNON_REACH); x++) {
      if (!is_wet(terrain[y * cols + x])) continue;
      const dist = (x - jx) * (x - jx) + (y - jy) * (y - jy);
      const dot = (x - jx) * dirx + (y - jy) * diry;
      if (dist >= 3 && dot >= 0 && 4 * dot * dot >= dist * dir2) cand_keep(run, dist, x, y);
    }
  }
}

export function land_win_run_on(win) {
  const { t: terrain, W: cols, ro: run } = win;
  for (let tip = 0; tip < win.tips.n; tip++) {
    const jx = win.tips.x[tip];
    const jy = win.tips.y[tip];
    if (terrain[jy * cols + jx] !== TV_PATH) continue;
    cands_find(win, tip);
    for (let cand = 0; cand < run.count; cand++) if (run_to(win, jx, jy, run.x[cand], run.y[cand]) > 0) break;
  }
}

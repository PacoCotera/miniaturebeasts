// A trail that runs to a ford goes on to one grass tile off it (owner bug 161; the reference's extendTrails, gen7/place.mjs, commits #842 to
// #845 after the pin f901589).
// The settle step gives up the last tiles of a trail beside a ford, so the trail stops 2 or more tiles short. This is run on the window the cell
// was drawn from AFTER the cell's terrain was taken (cell.mjs): what the decor and the hold read is the land as it was, and the tiles laid here
// are only the drawn land. From each ford tile a trail ran to, the nearest path tile within EXT_REACH (a king's step) that is 3 or more tiles from
// it is run on in a straight line towards the ford, at the width the trail has 3 tiles back from that end (1 or 2, never more), a column at a
// time on grass only, until one grass tile off the ford. It runs through props on its own tiles; it stops before a tile that is not grass or
// touches a ford. Where a column's 2 x 2 blocks cannot be drawn (water at a diagonal) the line takes ONE step sideways towards the ford (same
// width) and goes on; never a second.
// A ford a trail ran to that crosses nothing (water on one side only, the settle step having filled the stream's other bank) is a tan lobe on the
// bank: it is drawn as grass, so the path stops a grass tile off the water.
//   land_win_extend(win)   changes win.t in place; answers the number of tiles it changed (0: nothing was changed). It reads win.trail_t, the
//                          land as the trails left it
import { TV_DEEP, TV_WATER, TV_PATH, TV_GRASS, TV_FORD, land_block_ok } from './terrain-k.mjs';
import { EXT_REACH } from './window-k.mjs';

const UNSET = 99;   // the distance of no path tile found

function cheb(W, a, b) {
  return Math.max(Math.abs((a % W) - (b % W)), Math.abs(((a / W) | 0) - ((b / W) | 0)));
}

// 1 when a ford tile lies within r tiles (a king's step) of the tile k.
function ford_within(win, k, r) {
  const ext = win.ext;
  for (let i = 0; i < ext.nf; i++) if (cheb(win.W, ext.ford[i], k) <= r) return true;
  return false;
}

// 1 when the tile k has a tile of the trails' own path beside it, where the trails left the land (not the tiles beyond the window).
function path_beside(win, k) {
  const { trail_t, W } = win;
  const n = W * win.H;
  return (k + 1 < n && trail_t[k + 1] === TV_PATH) || (k - 1 >= 0 && trail_t[k - 1] === TV_PATH)
    || (k + W < n && trail_t[k + W] === TV_PATH) || (k - W >= 0 && trail_t[k - W] === TV_PATH);
}

// 1 when every 2 x 2 block with the tile k in it can be drawn.
function ok_around(win, k) {
  const { t, W, H, vals } = win;
  const x = k % W;
  const y = (k / W) | 0;
  for (let oy = -1; oy <= 0; oy++) {
    for (let ox = -1; ox <= 0; ox++) {
      const a = x + ox;
      const b = y + oy;
      if (a < 0 || b < 0 || a + 1 >= W || b + 1 >= H) continue;
      const j = b * W + a;
      vals[0] = t[j];
      vals[1] = t[j + 1];
      vals[2] = t[j + W];
      vals[3] = t[j + W + 1];
      if (!land_block_ok(vals, 4)) return false;
    }
  }
  return true;
}

// The tile of the line at its main coordinate m and lateral coordinate l (the line runs along x when ext.horiz, else along y).
function line_at(ext, W, m, l) {
  return ext.horiz ? l * W + m : m * W + l;
}

// Lays a column's n tiles (win.ext.cells): all grass or path, none beside the ford, each 2 x 2 they make drawable. Answers 1 when laid; when it
// cannot, nothing is laid.
function lay(win, n) {
  const { t, ext } = win;
  for (let i = 0; i < n; i++) {
    const k = ext.cells[i];
    if (ford_within(win, k, 1) || (t[k] !== TV_GRASS && t[k] !== TV_PATH)) return 0;
  }
  const mine = ext.mine;
  let m = 0;
  for (let i = 0; i < n; i++) if (t[ext.cells[i]] === TV_GRASS) mine[m++] = ext.cells[i];
  for (let i = 0; i < m; i++) t[mine[i]] = TV_PATH;
  for (let i = 0; i < m; i++) {
    if (ok_around(win, mine[i])) continue;
    for (let j = 0; j < m; j++) t[mine[j]] = TV_GRASS;
    return 0;
  }
  ext.laid += m;
  return 1;
}

// The run of path across the line at (m, l), 3 at most (0 where there is none).
function across(win, m, l) {
  const { t, W, ext } = win;
  if (m < 0 || m >= ext.main_max || l < 0 || l >= ext.lat_max || t[line_at(ext, W, m, l)] !== TV_PATH) return 0;
  let n = 1;
  for (let q = l - 1; q >= 0 && t[line_at(ext, W, m, q)] === TV_PATH && n < 3; q--) n++;
  for (let q = l + 1; q < ext.lat_max && t[line_at(ext, W, m, q)] === TV_PATH && n < 3; q++) n++;
  return n;
}

// The nearest path tile of the window to the ford tile f within EXT_REACH (the nearer by a king's step, then by the straight line); -1 for none.
function nearest_path(win, f) {
  const { t, W } = win;
  const fx = f % W;
  const fy = (f / W) | 0;
  let best = -1;
  let best_d = UNSET;
  let best_e = 0;
  for (let k = 0; k < W * win.H; k++) {
    if (t[k] !== TV_PATH) continue;
    const d = cheb(W, f, k);
    if (d > EXT_REACH) continue;
    const e = ((k % W) - fx) * ((k % W) - fx) + (((k / W) | 0) - fy) * (((k / W) | 0) - fy);
    if (d < best_d || (d === best_d && e < best_e)) {
      best = k;
      best_d = d;
      best_e = e;
    }
  }
  win.ext.near_d = best_d;
  return best;
}

// The line from the path tile p towards the ford tile f into win.ext: along x or y, its direction and its length in tiles, the first lateral
// tile and the width.
function line_make(win, f, p) {
  const { W, H, ext } = win;
  const dx = (f % W) - (p % W);
  const dy = ((f / W) | 0) - ((p / W) | 0);
  ext.horiz = Math.abs(dx) >= Math.abs(dy);
  ext.sgn = Math.sign(ext.horiz ? dx : dy);
  ext.span = Math.abs(ext.horiz ? dx : dy);
  ext.lat_max = ext.horiz ? H : W;
  ext.main_max = ext.horiz ? W : H;
  ext.main_p = ext.horiz ? p % W : (p / W) | 0;
  ext.lat_p = ext.horiz ? (p / W) | 0 : p % W;
  ext.flat = ext.horiz ? (f / W) | 0 : f % W;
  // the trail's width 3 tiles back from its end: the run of path across the line there (the end's own column when the trail is shorter)
  const back = across(win, ext.main_p - 3 * ext.sgn, ext.lat_p);
  ext.width = Math.min(back || across(win, ext.main_p, ext.lat_p) || 1, 2);
  const a = win.t[line_at(ext, W, ext.main_p, ext.lat_p - 1)];
  const b = win.t[line_at(ext, W, ext.main_p, ext.lat_p + 1)];
  ext.l0 = ext.width === 2 && a === TV_PATH && b !== TV_PATH ? ext.lat_p - 1 : ext.lat_p;   // the second tile lies on the side the path has
}

// The column's tiles at the main coordinate m from the lateral l0 into ext.cells, width of them; answers their count.
function column_set(win, m, l0) {
  const ext = win.ext;
  for (let i = 0; i < ext.width; i++) ext.cells[i] = line_at(ext, win.W, m, l0 + i);
  return ext.width;
}

// 1 when a tile of the column is beside the ford or is not grass or path.
function column_stops(win, n) {
  const { t, ext } = win;
  for (let i = 0; i < n; i++) {
    const k = ext.cells[i];
    if (ford_within(win, k, 1) || (t[k] !== TV_GRASS && t[k] !== TV_PATH)) return true;
  }
  return false;
}

// The column at m cannot be drawn: ONE step sideways towards the ford, same width, and on from there; never a second. Answers 1 when the
// column was laid at the new lateral tile (ext.l0 moved).
function column_jog(win, m) {
  const { W, ext } = win;
  const dl = Math.sign(2 * ext.flat - 2 * ext.l0 - (ext.width - 1));
  if (ext.jogged || !dl) return 0;
  const l1 = ext.l0 + dl;
  if (l1 < 2 || l1 + ext.width > ext.lat_max - 2) return 0;
  let n = column_set(win, m, l1);
  if (ext.width === 1) ext.cells[n++] = line_at(ext, W, m, ext.l0);   // one wide: the old row too, so the step joins edge to edge
  if (!lay(win, n)) return 0;
  ext.l0 = l1;
  ext.jogged = 1;
  return 1;
}

// 1 when a tile of the column lies within one grass tile of a ford: arrived.
function column_arrived(win, n) {
  for (let i = 0; i < n; i++) if (ford_within(win, win.ext.cells[i], 2)) return true;
  return false;
}

// The run along the line from p, a column a time.
function line_run(win) {
  const ext = win.ext;
  ext.jogged = 0;
  for (let step = 1; step <= ext.span; step++) {
    const m = ext.main_p + step * ext.sgn;
    if (m < 2 || m >= ext.main_max - 2 || ext.l0 < 2 || ext.l0 + ext.width > ext.lat_max - 2) return;   // keep off the window's edge
    let n = column_set(win, m, ext.l0);
    if (column_stops(win, n)) return;
    if (!lay(win, n)) {
      if (!column_jog(win, m)) return;
      n = column_set(win, m, ext.l0);
    }
    if (column_arrived(win, n)) return;
  }
}

// The runs to the fords a trail ran to.
function runs_make(win) {
  const ext = win.ext;
  for (let i = 0; i < ext.nf; i++) {
    const f = ext.ford[i];
    if (!path_beside(win, f)) continue;   // a ford tile a trail ran to
    const p = nearest_path(win, f);
    if (p < 0 || ext.near_d <= 2) continue;   // none near, or already within one grass tile
    line_make(win, f, p);
    line_run(win);
  }
}

// The reads of the lobe's tiles round the tile k: whether a trail ran there, and the sides water lies on.
function lobe_read(win, k) {
  const { t, trail_t, W, ext } = win;
  const n = W * win.H;
  if (k % W < 1 || ((k / W) | 0) < 1 || k % W >= W - 1 || ((k / W) | 0) >= win.H - 1) ext.edge = 1;
  for (let side = 0; side < 4; side++) {
    const j = k + (side === 0 ? -1 : side === 1 ? 1 : side === 2 ? -W : W);
    if (j >= 0 && j < n && trail_t[j] === TV_PATH) ext.ran = 1;
    if (j < 0 || j >= n) continue;
    if (t[j] === TV_FORD) {
      if (!ext.done[j]) {
        ext.done[j] = 1;
        ext.comp[ext.ncomp++] = j;
      }
    } else if (t[j] === TV_WATER || t[j] === TV_DEEP) ext.water[side] = 1;
  }
}

// Draws the lobe of fords as grass: a ford a trail ran to that crosses nothing (water on one side only, not at the window's edge).
function lobes_trim(win) {
  const { t, ext } = win;
  let trim = 0;
  ext.done.fill(0);
  for (let i = 0; i < ext.nf; i++) {
    const f = ext.ford[i];
    if (ext.done[f]) continue;
    ext.done[f] = 1;
    ext.comp[0] = f;
    ext.ncomp = 1;
    ext.ran = 0;
    ext.edge = 0;
    ext.water.fill(0);
    for (let c = 0; c < ext.ncomp; c++) lobe_read(win, ext.comp[c]);
    const across_x = ext.water[0] && ext.water[1];
    const across_y = ext.water[2] && ext.water[3];
    if (!ext.ran || ext.edge || across_x || across_y) continue;
    for (let c = 0; c < ext.ncomp; c++) t[ext.comp[c]] = TV_GRASS;
    trim += ext.ncomp;
  }
  return trim;
}

export function land_win_extend(win) {
  const { t, ext } = win;
  ext.nf = 0;
  for (let k = 0; k < win.W * win.H; k++) if (t[k] === TV_FORD) ext.ford[ext.nf++] = k;
  if (ext.nf === 0) return 0;
  ext.laid = 0;
  runs_make(win);
  return ext.laid + lobes_trim(win);
}

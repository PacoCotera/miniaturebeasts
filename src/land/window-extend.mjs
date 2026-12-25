// A trail that runs to a ford goes on to one grass tile off it, and window-mouths.mjs then lays that tile (owner bug 161, note 238; the
// reference's extendTrails, gen7/place.mjs, commits #842 to #845 after the pin f901589).
// The settle step gives up the last tiles of a trail beside a ford, so the trail stops 2 or more tiles short. This runs on the window the
// cell was drawn from AFTER the cell's terrain was taken (cell.mjs): what the decor and the hold read is the land as it was, and the tiles
// laid here are only the drawn land. From each ford tile a trail ran to, the nearest path tile within EXT_REACH (a king's step) that is 3
// or more tiles from it is run on in a straight line towards the ford, at the width the trail has 3 tiles back from that end (1 or 2,
// never more), a column at a time on grass only, until one grass tile off the ford. It runs through props on its own tiles; it stops
// before a tile that is not grass or touches a ford. Where a column's 2 x 2 blocks cannot be drawn (water at a diagonal) the line takes
// ONE step sideways towards the ford (same width) and goes on; never a second. window-mouths.mjs then lays the path on to the crossing.
// A ford a trail ran to that crosses nothing (water on one side only, the settle step having filled the stream's other bank) is a tan
// lobe on the bank: it is drawn as grass, so the path stops a grass tile off the water.
//   land_win_extend(win)   changes win.t in place; answers the number of tiles it changed (0: nothing was changed). It reads
//                          win.trail_t, the land as the trails left it
import { TV_DEEP, TV_WATER, TV_PATH, TV_GRASS, TV_FORD } from './terrain-k.mjs';
import { land_win_blocks_ok } from './window-tidy.mjs';
import { EXT_REACH, WIN_W } from './window-k.mjs';
import { land_win_mouths } from './window-mouths.mjs';

const SIDE_STEP = Int32Array.of(-1, 1, -WIN_W, WIN_W);   // the tile beside another: west, east, north, south
const UNSET = 99;   // the distance of no path tile found

function cheb(cols, first, second) {
  return Math.max(Math.abs((first % cols) - (second % cols)), Math.abs(((first / cols) | 0) - ((second / cols) | 0)));
}

// 1 when a ford tile lies within reach tiles (a king's step) of the tile.
function ford_within(win, tile, reach) {
  const ext = win.ext;
  for (let i = 0; i < ext.nf; i++) if (cheb(win.W, ext.ford[i], tile) <= reach) return true;
  return false;
}

// 1 when the tile has a tile of the trails' own path beside it, where the trails left the land (not the tiles beyond the window).
function path_beside(win, tile) {
  const { trail_t: trails, W: cols } = win;
  const size = cols * win.H;
  return (tile + 1 < size && trails[tile + 1] === TV_PATH) || (tile - 1 >= 0 && trails[tile - 1] === TV_PATH)
    || (tile + cols < size && trails[tile + cols] === TV_PATH) || (tile - cols >= 0 && trails[tile - cols] === TV_PATH);
}

// The tile of the line at its main coordinate and lateral coordinate (the line runs along x when ext.horiz, else along y).
function line_at(ext, cols, main, lat) {
  return ext.horiz ? lat * cols + main : main * cols + lat;
}

// 1 when a tile of the column is beside the ford or is not grass or path.
function column_stops(win, count) {
  const { t: terrain, ext } = win;
  for (let i = 0; i < count; i++) {
    const tile = ext.cells[i];
    if (ford_within(win, tile, 1) || (terrain[tile] !== TV_GRASS && terrain[tile] !== TV_PATH)) return true;
  }
  return false;
}

// Lays a column's tiles (win.ext.cells): all grass or path, none beside the ford, every 2 x 2 they make drawable. Answers 1 when laid.
function lay(win, count) {
  const { t: terrain, ext } = win;
  if (column_stops(win, count)) return 0;
  const mine = ext.mine;
  let made = 0;
  for (let i = 0; i < count; i++) if (terrain[ext.cells[i]] === TV_GRASS) mine[made++] = ext.cells[i];
  for (let i = 0; i < made; i++) terrain[mine[i]] = TV_PATH;
  for (let i = 0; i < made; i++) {
    if (land_win_blocks_ok(win, mine[i])) continue;
    for (let j = 0; j < made; j++) terrain[mine[j]] = TV_GRASS;
    return 0;
  }
  ext.laid += made;
  return 1;
}

// The path tiles in a row from the lateral tile lat + dir along the line at main, 2 at most.
function side_run(win, main, lat, dir) {
  const { t: terrain, W: cols, ext } = win;
  let count = 0;
  for (let at = lat + dir; at >= 0 && at < ext.lat_max && count < 2; at += dir) {
    if (terrain[line_at(ext, cols, main, at)] !== TV_PATH) break;
    count++;
  }
  return count;
}

// The run of path across the line at (main, lat), 3 at most (0 where there is none).
function across(win, main, lat) {
  const { t: terrain, W: cols, ext } = win;
  if (main < 0 || main >= ext.main_max || lat < 0 || lat >= ext.lat_max) return 0;
  if (terrain[line_at(ext, cols, main, lat)] !== TV_PATH) return 0;
  return Math.min(3, 1 + side_run(win, main, lat, -1) + side_run(win, main, lat, 1));
}

// The nearest path tile of the window to the ford tile within EXT_REACH
// (the nearer by a king's step, then by the straight line); -1 for none.
function nearest_path(win, ford) {
  const { t: terrain, W: cols } = win;
  const fx = ford % cols;
  const fy = (ford / cols) | 0;
  let best = -1;
  let best_step = UNSET;
  let best_dist = 0;
  for (let tile = 0; tile < cols * win.H; tile++) {
    if (terrain[tile] !== TV_PATH) continue;
    const step = cheb(cols, ford, tile);
    if (step > EXT_REACH) continue;
    const dist = ((tile % cols) - fx) * ((tile % cols) - fx) + (((tile / cols) | 0) - fy) * (((tile / cols) | 0) - fy);
    if (step < best_step || (step === best_step && dist < best_dist)) {
      best = tile;
      best_step = step;
      best_dist = dist;
    }
  }
  win.ext.near_step = best_step;
  return best;
}

// The width of the line and its first lateral tile.
function line_width(win) {
  const { t: terrain, W: cols, ext } = win;
  // the trail's width 3 tiles back from its end: the run of path across the line there (the end's own column when the trail is shorter)
  const back = across(win, ext.main_p - 3 * ext.sgn, ext.lat_p);
  ext.width = Math.min(back || across(win, ext.main_p, ext.lat_p) || 1, 2);
  const before = terrain[line_at(ext, cols, ext.main_p, ext.lat_p - 1)];
  const after = terrain[line_at(ext, cols, ext.main_p, ext.lat_p + 1)];
  // the second tile lies on the side the path has
  ext.l0 = ext.width === 2 && before === TV_PATH && after !== TV_PATH ? ext.lat_p - 1 : ext.lat_p;
}

// The line from the path tile towards the ford tile into win.ext: its axis, direction, length, first lateral tile and width.
function line_make(win, ford, path) {
  const { W: cols, H: rows, ext } = win;
  const dx = (ford % cols) - (path % cols);
  const dy = ((ford / cols) | 0) - ((path / cols) | 0);
  ext.horiz = Math.abs(dx) >= Math.abs(dy);
  if (ext.horiz) {
    ext.sgn = Math.sign(dx);
    ext.span = Math.abs(dx);
    ext.lat_max = rows;
    ext.main_max = cols;
    ext.main_p = path % cols;
    ext.lat_p = (path / cols) | 0;
    ext.ford_lat = (ford / cols) | 0;
  } else {
    ext.sgn = Math.sign(dy);
    ext.span = Math.abs(dy);
    ext.lat_max = cols;
    ext.main_max = rows;
    ext.main_p = (path / cols) | 0;
    ext.lat_p = path % cols;
    ext.ford_lat = ford % cols;
  }
  line_width(win);
}

// The column's tiles at the main coordinate from the lateral l0 into ext.cells, width of them; answers their count.
function column_set(win, main, lat) {
  const ext = win.ext;
  for (let i = 0; i < ext.width; i++) ext.cells[i] = line_at(ext, win.W, main, lat + i);
  return ext.width;
}

// The column at main cannot be drawn: ONE step sideways towards the ford, same width, and on from there; never a second. Answers 1 when the
// column was laid at the new lateral tile (ext.l0 moved).
function column_jog(win, main) {
  const { W: cols, ext } = win;
  const toward = Math.sign(2 * ext.ford_lat - 2 * ext.l0 - (ext.width - 1));
  if (ext.jogged || !toward) return 0;
  const lat = ext.l0 + toward;
  if (lat < 2 || lat + ext.width > ext.lat_max - 2) return 0;
  let count = column_set(win, main, lat);
  if (ext.width === 1) ext.cells[count++] = line_at(ext, cols, main, ext.l0);   // one wide: the old row too, so the step joins edge to edge
  if (!lay(win, count)) return 0;
  ext.l0 = lat;
  ext.jogged = 1;
  return 1;
}

// 1 when a tile of the column lies within one grass tile of a ford: arrived.
function column_arrived(win, count) {
  for (let i = 0; i < count; i++) if (ford_within(win, win.ext.cells[i], 2)) return true;
  return false;
}

// The run along the line from the path tile, a column a time.
function line_run(win) {
  const ext = win.ext;
  ext.jogged = 0;
  for (let step = 1; step <= ext.span; step++) {
    const main = ext.main_p + step * ext.sgn;
    if (main < 2 || main >= ext.main_max - 2 || ext.l0 < 2 || ext.l0 + ext.width > ext.lat_max - 2) return;   // keep off the window's edge
    let count = column_set(win, main, ext.l0);
    if (column_stops(win, count)) return;
    if (!lay(win, count)) {
      if (!column_jog(win, main)) return;
      count = column_set(win, main, ext.l0);
    }
    if (column_arrived(win, count)) return;
  }
}

// The runs to the fords a trail ran to.
function runs_make(win) {
  const ext = win.ext;
  for (let i = 0; i < ext.nf; i++) {
    const ford = ext.ford[i];
    if (!path_beside(win, ford)) continue;   // a ford tile a trail ran to
    const path = nearest_path(win, ford);
    if (path < 0 || ext.near_step <= 2) continue;   // none near, or already within one grass tile
    line_make(win, ford, path);
    line_run(win);
  }
}

// The tile beside a tile of the lobe, on the side (0 west, 1 east, 2 north, 3 south): a path of the trails, a ford of the lobe, or water.
function lobe_side(win, tile, side) {
  const { t: terrain, trail_t: trails, ext } = win;
  if (tile < 0 || tile >= win.W * win.H) return;
  if (trails[tile] === TV_PATH) ext.ran = 1;
  if (terrain[tile] !== TV_FORD) {
    if (terrain[tile] === TV_WATER || terrain[tile] === TV_DEEP) ext.water[side] = 1;
  } else if (!ext.done[tile]) {
    ext.done[tile] = 1;
    ext.comp[ext.ncomp++] = tile;
  }
}

// The reads of the lobe's tile: whether it lies on the window's edge, whether a trail ran beside it, and the sides water lies on.
function lobe_read(win, tile) {
  const { W: cols, H: rows, ext } = win;
  const x = tile % cols;
  const y = (tile / cols) | 0;
  if (x < 1 || y < 1 || x >= cols - 1 || y >= rows - 1) ext.edge = 1;
  for (let side = 0; side < 4; side++) lobe_side(win, tile + SIDE_STEP[side], side);
}

// 1 when the fords read (ext.comp) are a lobe: a trail ran to them, they are off the window's edge, and water lies on one side only.
function is_lobe(ext) {
  if (!ext.ran || ext.edge) return false;
  return !(ext.water[0] && ext.water[1]) && !(ext.water[2] && ext.water[3]);
}

// Draws the lobe of fords as grass: a ford a trail ran to that crosses nothing (water on one side only, not at the window's edge).
function lobes_trim(win) {
  const { t: terrain, ext } = win;
  let trim = 0;
  ext.done.fill(0);
  for (let i = 0; i < ext.nf; i++) {
    const ford = ext.ford[i];
    if (ext.done[ford]) continue;
    ext.done[ford] = 1;
    ext.comp[0] = ford;
    ext.ncomp = 1;
    ext.ran = 0;
    ext.edge = 0;
    ext.water.fill(0);
    for (let at = 0; at < ext.ncomp; at++) lobe_read(win, ext.comp[at]);
    if (!is_lobe(ext)) continue;
    for (let at = 0; at < ext.ncomp; at++) terrain[ext.comp[at]] = TV_GRASS;
    trim += ext.ncomp;
  }
  return trim;
}

export function land_win_extend(win) {
  const { t: terrain, ext } = win;
  ext.nf = 0;
  for (let tile = 0; tile < win.W * win.H; tile++) if (terrain[tile] === TV_FORD) ext.ford[ext.nf++] = tile;
  if (ext.nf === 0) return 0;
  ext.laid = 0;
  runs_make(win);
  const trim = lobes_trim(win);
  return ext.laid + trim + land_win_mouths(win);
}

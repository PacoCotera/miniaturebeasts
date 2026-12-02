// No bump or notch under 2 tiles (gen7/levels.mjs:573-634; cliff-rules 6): a strip of raised land (a bump) or low land (a notch) one tile
// thick and 1 to 4 tiles long that
// stands out of a straight edge and comes back (the tile beyond it and the tiles before and after it along the edge are the other level,
// the tiles behind it its own) is
// cut (a bump) or filled (a notch), so the edge runs straight past it. An edit is kept when it makes no shape check fail that did not,
// leaves no straight run over its cap,
// and touches no held tile (and raises none the rule keeps low). Found in raster order. Returns the number of edits.
// Every strip is judged on the land as the pass found it (a snapshot S.br), never on another strip's edit; the edits are then made
// together, and one whose box fails more
// shape checks than the snapshot's did (two edits side by side) is undone. Every read a decision makes lies inside one cell (the cell's
// tiles are the same in every window
// that shows it at or next to its middle), so a strip whose reads would cross a cell edge is left.
// The reference keeps the accepted edits in a list: here S.ac_* hold up to BUMP_ACC of them (S.bump_over counts the ones that did not
// fit; the checker shows it is 0).
import { CW, CH } from './levels-k.mjs';
import { raster_foot_room } from './levels-raster-pat.mjs';
import { raster_viol_at } from './levels-raster-viol.mjs';

export const BUMP_MAX = 4;
export const BUMP_ACC = 8192;
const CAP_SIDE = 10;
const CAP_SOUTH = 10;
const CAP_RIM = 14;
const FAR = 1e9;
const DIRS_X = [1, -1, 0, 0];
const DIRS_Y = [0, 0, 1, -1];

// The tile (x, y) of the snapshot, -1 outside the raster.
function rd(S, x, y) {
  return x < 0 || y < 0 || x >= S.bw || y >= S.bh ? -1 : S.br[y * S.bw + x];
}

// Whether the tile (x, y) lies in the cell the strip's reads must stay in (S.cx0 .. S.cy1, in window tiles).
function in_cell(S, x, y) {
  return x >= S.cx0 && x <= S.cx1 && y >= S.cy0 && y <= S.cy1;
}

// The edge tile at (a, b) facing (ox, oy): raised, the tile that way low.
function is_edge(S, a, b, ox, oy) {
  return rd(S, a, b) === 1 && rd(S, a + ox, b + oy) === 0;
}

// The straight run of edge tiles through (x, y) that face (ox, oy), along the edge; a run that reaches the cell's edge is taken as over
// its cap.
function run_at(S, x, y, ox, oy) {
  const ax = oy ? 1 : 0;
  const ay = ox ? 1 : 0;
  if (!is_edge(S, x, y, ox, oy)) return 0;
  let k = 1;
  for (let t = 1; is_edge(S, x + t * ax, y + t * ay, ox, oy); t++) {
    if (!in_cell(S, x + t * ax + ox, y + t * ay + oy) || !in_cell(S, x + (t + 1) * ax, y + (t + 1) * ay)) return FAR;
    k++;
  }
  for (let t = 1; is_edge(S, x - t * ax, y - t * ay, ox, oy); t++) {
    if (!in_cell(S, x - t * ax + ox, y - t * ay + oy) || !in_cell(S, x - (t + 1) * ax, y - (t + 1) * ay)) return FAR;
    k++;
  }
  return k;
}

function cap_of(ox, oy) {
  return ox ? CAP_SIDE : oy > 0 ? CAP_SOUTH : CAP_RIM;
}

// The shape checks an edit of the tiles of try tn can change: violAt of every tile that reads one of them (1 column each side, footRoom
// rows above, 2 below), in S.bbox;
// returns 0 when what those checks read (2 columns, 2 rows above, footRoom below) leaves the cell.
function box_of(S, tn) {
  let a = FAR;
  let b = FAR;
  let c = -1;
  let d = -1;
  for (let j = 0; j < S.bt_n[tn]; j++) {
    const i = S.bt_i[tn * BUMP_MAX + j];
    const x = i % S.bw;
    const y = (i / S.bw) | 0;
    a = Math.min(a, x);
    c = Math.max(c, x);
    b = Math.min(b, y);
    d = Math.max(d, y);
  }
  const fr = raster_foot_room(S.bfr);
  S.bbox[0] = a - 1;
  S.bbox[1] = b - fr;
  S.bbox[2] = c + 1;
  S.bbox[3] = d + 2;
  return in_cell(S, S.bbox[0] - 1, S.bbox[1] - 2) && in_cell(S, S.bbox[2] + 1, S.bbox[3] + fr) ? 1 : 0;
}

// The failing shape checks over the box in arr.
function count(S, arr, box0, box1, box2, box3) {
  let s = 0;
  for (let y = box1; y <= box3; y++) for (let x = box0; x <= box2; x++) s += raster_viol_at(arr, S.bw, S.bh, x, y, S.bfr);
  return s;
}

// Whether the try tn may be made: no tile off the raster, held, kept low where it would raise, or already at its level.
function try_refused(S, tn, lk, noRaise) {
  const n = S.bw * S.bh;
  for (let j = 0; j < S.bt_n[tn]; j++) {
    const i = S.bt_i[tn * BUMP_MAX + j];
    const to = S.bt_to[tn * BUMP_MAX + j];
    if (i < 0 || i >= n || (lk && lk[i]) || (to === 1 && noRaise[i]) || S.br[i] === to) return true;
  }
  return false;
}

function try_set_tiles(S, tn, flip) {
  for (let j = 0; j < S.bt_n[tn]; j++) {
    const i = S.bt_i[tn * BUMP_MAX + j];
    S.br[i] = flip ? 1 - S.bt_to[tn * BUMP_MAX + j] : S.bt_to[tn * BUMP_MAX + j];
  }
}

// A carried strip must end the out-and-back: past its new end the edge turns (a corner or a step), it does not come back to the line
// (that would only be a longer bump).
function carried_back(S, tn) {
  const { sx: x, sy: y, sox: ox, soy: oy, sax: ax, say: ay, sv: v, sk: k } = S;
  const dir = S.bt_dir[tn];
  let j = dir > 0 ? k : -1;
  while (in_cell(S, x + j * ax + ox, y + j * ay + oy) && in_cell(S, x + j * ax - ox, y + j * ay - oy)
    && rd(S, x + j * ax, y + j * ay) === v && rd(S, x + j * ax + ox, y + j * ay + oy) === 1 - v) j += dir;
  if (!in_cell(S, x + j * ax + ox, y + j * ay + oy) || !in_cell(S, x + j * ax - ox, y + j * ay - oy)) return true;
  return rd(S, x + j * ax, y + j * ay) === 1 - v && rd(S, x + j * ax - ox, y + j * ay - oy) === v;
}

// The edge a cut or fill leaves: a bump cut leaves the tiles behind it facing out; a notch filled leaves the strip itself facing back;
// over its cap.
function over_cap(S) {
  const v = S.sv;
  const ex = v ? S.sx - S.sox : S.sx;
  const ey = v ? S.sy - S.soy : S.sy;
  const fx = v ? S.sox : -S.sox;
  const fy = v ? S.soy : -S.soy;
  return run_at(S, ex, ey, fx, fy) > cap_of(fx, fy);
}

function accept(S, tn) {
  const a = S.ac_n_total;
  if (a >= BUMP_ACC) {
    S.bump_over++;
    return;
  }
  S.ac_n_total++;
  S.ac_len[a] = S.bt_n[tn];
  for (let j = 0; j < S.bt_n[tn]; j++) {
    S.ac_i[a * BUMP_MAX + j] = S.bt_i[tn * BUMP_MAX + j];
    S.ac_to[a * BUMP_MAX + j] = S.bt_to[tn * BUMP_MAX + j];
  }
  for (let j = 0; j < 4; j++) S.ac_box[a * 4 + j] = S.bbox[j];
  S.ac_before[a] = S.bfore;
}

// The try tn judged on the snapshot (the tiles set, the checks counted, the tiles put back); 1 when it is kept in the list of accepted
// edits.
function judge(S, tn) {
  const b = S.bbox;
  const before = count(S, S.br, b[0], b[1], b[2], b[3]);
  try_set_tiles(S, tn, false);
  const back = tn !== 0 && carried_back(S, tn);
  const worse = count(S, S.br, b[0], b[1], b[2], b[3]) > before;
  const capped = back || (tn === 0 && over_cap(S));
  try_set_tiles(S, tn, true);
  if (worse || capped) return 0;
  S.bfore = before;
  accept(S, tn);
  return 1;
}

// The tries at the strip (S.sx, S.sy, S.sk long): the strip turned to the other level (try 0), else the strip carried on along the edge,
// forward then back, by 1 to BUMP_MAX
// tiles of its own level (it then meets the next turn and its out-and-back becomes one step).
function make_tries(S) {
  const W = S.bw;
  const { sx: x, sy: y, sax: ax, say: ay, sv: v, sk: k } = S;
  S.bt_n[0] = k;
  for (let j = 0; j < k; j++) {
    S.bt_i[j] = (y + j * ay) * W + x + j * ax;
    S.bt_to[j] = 1 - v;
  }
  for (let t = 1; t <= 2 * BUMP_MAX; t++) {
    const dir = t <= BUMP_MAX ? 1 : -1;
    const m = t <= BUMP_MAX ? t : t - BUMP_MAX;
    S.bt_n[t] = m;
    S.bt_dir[t] = dir;
    for (let j = 0; j < m; j++) {
      const jj = dir > 0 ? k + j : -1 - j;
      S.bt_i[t * BUMP_MAX + j] = (y + jj * ay) * W + x + jj * ax;
      S.bt_to[t * BUMP_MAX + j] = v;
    }
  }
}

// The cell holding the tile (x, y) becomes the cell the reads must stay in.
function set_cell(S, x, y, gx0, gy0) {
  const X = Math.floor((gx0 + x) / CW);
  const Y = Math.floor((gy0 + y) / CH);
  S.cx0 = X * CW - gx0;
  S.cy0 = Y * CH - gy0;
  S.cx1 = S.cx0 + CW - 1;
  S.cy1 = S.cy0 + CH - 1;
}

// The length of the strip at (x, y) facing (ox, oy), or 0 when it is not a bump or notch: one tile thick, 1 to BUMP_MAX long, with the
// other level beyond it and
// before and after it, and its own level behind it.
function strip_length(S, x, y, ox, oy, ax, ay, v) {
  if (rd(S, x + ox, y + oy) !== 1 - v || rd(S, x - ax, y - ay) === v) return 0;
  let k = 0;
  while (k <= BUMP_MAX && strip_tile(S, x + k * ax, y + k * ay, ox, oy, v)) k++;
  if (k < 1 || k > BUMP_MAX || rd(S, x + k * ax, y + k * ay) !== 1 - v) return 0;
  for (let j = -1; j <= k; j++) if (rd(S, x + j * ax - ox, y + j * ay - oy) !== v) return 0;
  return k;
}

// The tile (a, b) is the strip's own level with the other level beyond it.
function strip_tile(S, a, b, ox, oy, v) {
  return rd(S, a, b) === v && rd(S, a + ox, b + oy) === 1 - v;
}

// The strip at (x, y) facing d: the first try that is kept goes in the list.
function bump_dir(S, x, y, d, gx0, gy0, lk, noRaise) {
  const ox = DIRS_X[d];
  const oy = DIRS_Y[d];
  const ax = oy ? 1 : 0;
  const ay = ox ? 1 : 0;
  const v = S.br[y * S.bw + x];
  const k = strip_length(S, x, y, ox, oy, ax, ay, v);
  if (k === 0) return;
  set_cell(S, x, y, gx0, gy0);
  const bx = Math.abs(ox);
  const by = Math.abs(oy);
  if (!in_cell(S, x - ax - bx, y - ay - by) || !in_cell(S, x + k * ax + bx, y + k * ay + by)) return;
  S.sx = x;
  S.sy = y;
  S.sox = ox;
  S.soy = oy;
  S.sax = ax;
  S.say = ay;
  S.sv = v;
  S.sk = k;
  make_tries(S);
  for (let tn = 0; tn <= 2 * BUMP_MAX; tn++) {
    if (try_refused(S, tn, lk, noRaise) || !box_of(S, tn)) continue;
    if (judge(S, tn)) return;
  }
}

// The accepted edits made together (in order; one whose tiles another has changed already is passed over), then each checked on the
// result and undone when
// its box fails more checks than before. Returns the number kept.
function make_edits(S, rOut) {
  let made = 0;
  for (let a = 0; a < S.ac_n_total; a++) {
    let clash = false;
    for (let j = 0; j < S.ac_len[a]; j++) if (rOut[S.ac_i[a * BUMP_MAX + j]] !== S.br[S.ac_i[a * BUMP_MAX + j]]) clash = true;
    if (clash) continue;
    for (let j = 0; j < S.ac_len[a]; j++) rOut[S.ac_i[a * BUMP_MAX + j]] = S.ac_to[a * BUMP_MAX + j];
    S.made[made++] = a;
  }
  let n = 0;
  for (let m = 0; m < made; m++) {
    const a = S.made[m];
    const bx = S.ac_box;
    if (count(S, rOut, bx[a * 4], bx[a * 4 + 1], bx[a * 4 + 2], bx[a * 4 + 3]) > S.ac_before[a]) {
      for (let j = 0; j < S.ac_len[a]; j++) rOut[S.ac_i[a * BUMP_MAX + j]] = 1 - S.ac_to[a * BUMP_MAX + j];
    } else n++;
  }
  return n;
}

// rOut is edited in place; returns the number of edits. Only the window's middle cell and the ring of cells round it are looked at (the
// place keeps the middle cell,
// and the seam compares the cells next to it). gx0, gy0: the world tile of the raster's first tile.
export function raster_flatten_bumps(S, rOut, W, H, rule, lk, noRaise, gx0, gy0) {
  S.br.set(rOut.subarray(0, W * H));
  S.bw = W;
  S.bh = H;
  S.bfr = rule.faceRows;
  S.ac_n_total = 0;
  S.bump_over = 0;
  const wr = rule.window;
  const ya = Math.max(2, (wr - 1) * CH);
  const yb = Math.min(H - 2, (wr + 2) * CH);
  const xa = Math.max(2, (wr - 1) * CW);
  const xb = Math.min(W - 2, (wr + 2) * CW);
  for (let y = ya; y < yb; y++) {
    for (let x = xa; x < xb; x++) {
      const i0 = y * W + x;
      const v0 = S.br[i0];
      if (S.br[i0 - 1] === v0 && S.br[i0 + 1] === v0 && S.br[i0 - W] === v0 && S.br[i0 + W] === v0) continue;
      for (let d = 0; d < 4; d++) bump_dir(S, x, y, d, gx0, gy0, lk, noRaise);
    }
  }
  return make_edits(S, rOut);
}

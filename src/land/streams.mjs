// Streams, fords and bridges in the place, the realm's side (reference gen7/streams.mjs:1-74, 134-152): the width classes, the pieces of
// every stream by world cell, the falls' site and the bridges
// of the realm. What is drawn into a window is streams-draw.mjs. The context record C (ctx.mjs) holds the tables; the reference's Maps by
// cell are a table by cell.
//   land_streams_make(C) the flow classes (fc_t1, fc_t2: the terciles of the flow over the cells of the realm's streams) and the pieces:
//   each stretch of a stream through a cell, in the order
//                           the streams and their cells run. Piece p: sp_fid[p] (the stream's number), sp_c (the world cell), sp_in_side,
//                           sp_in_off, sp_out_side, sp_out_off (the port's side, PORT_*,
//                           and offset along the edge; PORT_NONE where the piece has none), sp_w_in, sp_w_out (the width at each),
//                           sp_bend_x, sp_bend_y (the cell-local bend point), sp_mouth,
//                           sp_from_raised, sp_source (1 or 0), sp_drop (DROP_*, 0 none). The pieces of a cell c are sp_by[sp_by_start[c]
//                           .. sp_by_start[c + 1]), in the order made; sp_n of them
//   land_flow_width(C, c)   the width of a stream at the world cell c: 2, 3 or 4
//   land_bridges_make(C) the bridges of the realm as a place lays them: bl_n, bl_off[b] (the bank port's row, axis x, or column, axis y,
//   the trail meets the span at); the cells and the axis are
//                           the trail tables' (tr_br_cells, tr_br_n, tr_br_axis)
//   land_falls_site(win, ox, oy, port_col, wayups, gx0, gy0, out) the falls' site of a stream that comes out of raised land through a south
//   face (R12): the 2 face columns nearest the stream's port, in a
//                           straight run of the face 4 or more tiles long, clear of every way up. Answers 1 and out = [x, lip, run, held,
//                           tier, d, 1] (Float64Array 7; the window tile of the pair's left column and
//                           of the lip's row, the run's length, 1 when the run is shorter than 6, its tier, its distance), or 0 (out all
//                           zero) when no straight run of 2 exists.
//                           win is { raised, W, H } (raised: 1 on raised land), wayups { n, x, y, w } (world tiles).
import { dice_start, dice_int, dice_str, dice_end } from '../rules/dice.mjs';
import { RW, NR } from './realm-k.mjs';
import { num_sort } from './num.mjs';
import { port_at } from './region-hash.mjs';
import { FK_STREAM, MOUTH_END } from './features-k.mjs';
import { CW } from './levels-k.mjs';
import { land_port_off } from './ctx-trails.mjs';
import { land_draw_arrays } from './streams-draw.mjs';
import { PORT_E, PORT_S, PORT_W, PORT_N, PORT_NONE, PIECES_CAP, BRIDGES_CAP } from './ctx-k.mjs';

const CHAIN_CAP = 4096;      // the cells of one stream and its mouth
const FLOW_CAP = 16384;      // the cells of every stream of a realm

export function land_streams_arrays(C) {
  C.fc_t1 = 0;
  C.fc_t2 = 0;
  C.fc_vals = new Float64Array(FLOW_CAP);
  C.fc_idx = new Int32Array(FLOW_CAP);
  C.fc_tmp = new Int32Array(FLOW_CAP);
  C.fc_over = 0;
  C.sp_n = 0;
  C.sp_chain = new Int32Array(CHAIN_CAP);
  C.sp_has_mouth = 0;
  C.sp_fid = new Int32Array(PIECES_CAP);
  C.sp_c = new Int32Array(PIECES_CAP);
  C.sp_in_side = new Int8Array(PIECES_CAP);
  C.sp_in_off = new Int32Array(PIECES_CAP);
  C.sp_out_side = new Int8Array(PIECES_CAP);
  C.sp_out_off = new Int32Array(PIECES_CAP);
  C.sp_w_in = new Uint8Array(PIECES_CAP);
  C.sp_w_out = new Uint8Array(PIECES_CAP);
  C.sp_bend_x = new Int32Array(PIECES_CAP);
  C.sp_bend_y = new Int32Array(PIECES_CAP);
  C.sp_mouth = new Uint8Array(PIECES_CAP);
  C.sp_from_raised = new Uint8Array(PIECES_CAP);
  C.sp_source = new Uint8Array(PIECES_CAP);
  C.sp_drop = new Uint8Array(PIECES_CAP);
  C.sp_by_start = new Int32Array(NR + 1);
  C.sp_by = new Int32Array(PIECES_CAP);
  C.bl_n = 0;
  C.bl_off = new Int32Array(BRIDGES_CAP);
  land_draw_arrays(C);
}

function flow_cmp(a, b, rec) {
  return rec.fc_vals[a] - rec.fc_vals[b];
}

// The width classes: the flow terciles of the realm's streams (R5), the sorted flows read at a third and two thirds.
function flow_classes(C) {
  const F = C.W.F;
  const acc = C.W.realm.acc;
  let n = 0;
  for (let i = 0; i < F.nlist; i++) {
    if (F.ls_kind[i] !== FK_STREAM) continue;
    for (let k = 0; k < F.ls_count[i]; k++) {
      if (n === FLOW_CAP) {
        C.fc_over++;
        continue;
      }
      C.fc_idx[n] = n;
      C.fc_vals[n++] = acc[F.ls_cells[F.ls_start[i] + k]];
    }
  }
  num_sort(C.fc_idx, n, flow_cmp, C, C.fc_tmp);
  C.fc_t1 = n ? C.fc_vals[C.fc_idx[Math.floor(n / 3)]] : 0;
  C.fc_t2 = n ? C.fc_vals[C.fc_idx[Math.floor((2 * n) / 3)]] : 0;
}

export function land_flow_width(C, c) {
  const a = C.W.realm.acc[c];
  return a < C.fc_t1 ? 2 : a < C.fc_t2 ? 3 : 4;
}

// The port of the edge between two world cells as seen from cur: the side of cur it lies on (into p.in_side or p.out_side) and its offset
// along the edge.
function port_of(C, p, which, cx, cy, ox, oy) {
  let side;
  let off;
  if (oy === cy) {
    side = ox > cx ? PORT_E : PORT_W;
    off = port_at(C.seed, Math.min(cx, ox), cy, false);
  } else {
    side = oy > cy ? PORT_S : PORT_N;
    off = port_at(C.seed, cx, Math.min(cy, oy), true);
  }
  if (which === 0) {
    C.sp_in_side[p] = side;
    C.sp_in_off[p] = off;
  } else {
    C.sp_out_side[p] = side;
    C.sp_out_off[p] = off;
  }
}

// The cell-local bend point of a stream in a cell (the sector's own).
function bend_of(C, p, cx, cy) {
  const h = dice_end(dice_int(dice_int(dice_str(dice_str(dice_int(dice_start(), C.seed), 'gen7'), 'sbend'), cx), cy));
  C.sp_bend_x[p] = 12 + (h % 9) - 4;
  C.sp_bend_y[p] = 14 + (((h >>> 8) % 9)) - 4;
}

// The chain of cells a stream's pieces run through: its cells from the one before the last it was seen at, and its mouth when that is a
// cell of its own. Answers the chain's length.
function chain_of(C, i, seen) {
  const F = C.W.F;
  const n = F.ls_n[i];
  const w = F.w;
  const first = Math.max(0, seen - 1);
  let len = 0;
  for (let k = first; k < F.ls_count[i]; k++) C.sp_chain[len++] = F.ls_cells[F.ls_start[i] + k];
  const mouth = w.st_mouth_kind[n] === MOUTH_END ? -1 : w.st_mouth_c[n];
  C.sp_has_mouth = mouth >= 0 && mouth !== F.ls_cells[F.ls_start[i] + F.ls_count[i] - 1] ? 1 : 0;
  if (C.sp_has_mouth) C.sp_chain[len++] = mouth;
  return len;
}

// One piece: the stretch of the stream in chain cell i.
function piece_at(C, n, seen, len, i) {
  const p = C.sp_n++;
  const c = C.sp_chain[i];
  const cx = c % RW;
  const cy = (c / RW) | 0;
  const mouth = C.sp_has_mouth === 1 && i === len - 1;
  const wc = mouth ? land_flow_width(C, C.sp_chain[i - 1]) : land_flow_width(C, c);
  C.sp_fid[p] = n;
  C.sp_c[p] = c;
  C.sp_in_side[p] = PORT_NONE;
  C.sp_out_side[p] = PORT_NONE;
  C.sp_in_off[p] = 0;
  C.sp_out_off[p] = 0;
  if (i > 0) port_of(C, p, 0, cx, cy, C.sp_chain[i - 1] % RW, (C.sp_chain[i - 1] / RW) | 0);
  if (i + 1 < len) port_of(C, p, 1, cx, cy, C.sp_chain[i + 1] % RW, (C.sp_chain[i + 1] / RW) | 0);
  C.sp_w_in[p] = i > 0 ? land_flow_width(C, C.sp_chain[i - 1]) : wc;
  C.sp_w_out[p] = wc;
  bend_of(C, p, cx, cy);
  C.sp_mouth[p] = mouth ? 1 : 0;
  C.sp_from_raised[p] = i === 1 && seen > 0 ? 1 : 0;
  C.sp_source[p] = i === 0 ? 1 : 0;
  C.sp_drop[p] = C.W.F.w.st_drop[n];
}

// The pieces by cell: a stable counting sort of the pieces by their cell.
function pieces_by_cell(C) {
  const start = C.sp_by_start;
  start.fill(0);
  for (let p = 0; p < C.sp_n; p++) start[C.sp_c[p] + 1]++;
  for (let c = 0; c < NR; c++) start[c + 1] += start[c];
  for (let p = 0; p < C.sp_n; p++) C.sp_by[start[C.sp_c[p]]++] = p;
  for (let c = NR; c > 0; c--) start[c] = start[c - 1];
  start[0] = 0;
}

function pieces_make(C) {
  const F = C.W.F;
  C.sp_n = 0;
  for (let i = 0; i < F.nlist; i++) {
    if (F.ls_kind[i] !== FK_STREAM) continue;
    const n = F.ls_n[i];
    const seen = F.w.st_seen[n];
    const len = chain_of(C, i, seen);
    for (let k = seen > 0 ? 1 : 0; k < len && C.sp_n < PIECES_CAP; k++) piece_at(C, n, seen, len, k);
  }
  pieces_by_cell(C);
}

export function land_bridges_make(C) {
  C.bl_n = C.tr_nb;
  for (let b = 0; b < C.tr_nb; b++) {
    const e0 = C.tr_br_a[b];
    const c0 = C.tr_br_cells[b * 2];
    C.bl_off[b] = land_port_off(C, e0 % RW, (e0 / RW) | 0, c0 % RW, (c0 / RW) | 0);
  }
}

export function land_streams_make(C) {
  flow_classes(C);
  pieces_make(C);
  land_bridges_make(C);
}

// ---- the falls' site ----

function is_lip(win, x, y) {
  const r = win.raised;
  const W = win.W;
  return x >= 0 && y >= 1 && x < W && y + 1 < win.H && r[y * W + x] === 1 && r[y * W + x - W] === 1 && r[y * W + x + W] === 0;
}

function near_wayup(wayups, gx0, gy0, x, y) {
  for (let i = 0; i < wayups.n; i++) {
    if (x + 1 >= wayups.x[i] - gx0 - 2 && x <= wayups.x[i] - gx0 + wayups.w[i] + 1 && Math.abs(y - (wayups.y[i] - gy0)) <= 4) return true;
  }
  return false;
}

// Tier 0: a run of 6 or more with 2 tiles each side of the pair; tier 1: a run of 4 or 5 (the pair in its middle, held);
// tier 2: a run of 2 or 3 (listed).
function tier_of(run) {
  return run >= 6 ? 0 : run >= 4 ? 1 : run >= 2 ? 2 : -1;
}

function keep_pair(out, px, y, run, tier, d) {
  out[0] = px;
  out[1] = y;
  out[2] = run;
  out[3] = tier > 0 ? 1 : 0;
  out[4] = tier;
  out[5] = d;
  out[6] = 1;
}

// The run of lip tiles from x to x1 on the row y: its pairs tried, the nearest to the port kept in out (out[6] is 1 once one is kept).
function run_pairs(win, wayups, gx0, gy0, x, y, x1, oy, port_col, out) {
  const run = x1 - x + 1;
  const tier = tier_of(run);
  if (tier < 0) return;
  const lo = tier ? x + ((run - 2) >> 1) : x + 2;
  const hi = tier ? lo : x1 - 3;
  for (let px = lo; px <= hi; px++) {
    if (near_wayup(wayups, gx0, gy0, px, y)) continue;
    const d = Math.abs(px + 1 - port_col) + 0.2 * Math.abs(y - oy) + tier * 40;
    if (out[6] === 0 || d < out[5]) keep_pair(out, px, y, run, tier, d);
  }
}

export function land_falls_site(win, ox, oy, port_col, wayups, gx0, gy0, out) {
  out.fill(0);
  const ymax = Math.min(win.H - 2, oy + 12);
  for (let y = Math.max(1, oy - 8); y < ymax; y++) {
    for (let x = ox + 2; x < ox + CW - 2; x++) {
      if (!is_lip(win, x, y) || is_lip(win, x - 1, y)) continue;
      let x1 = x;
      while (x1 + 1 < ox + CW - 1 && is_lip(win, x1 + 1, y)) x1++;
      run_pairs(win, wayups, gx0, gy0, x, y, x1, oy, port_col, out);
      x = x1;
    }
  }
  return out[6];
}

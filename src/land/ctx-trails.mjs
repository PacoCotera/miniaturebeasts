// The realm's trails as a place draws them, and the ports on a cell's sides (reference gen7/place.mjs:178-208: trailsOf, portTiles,
// edgeKey, portOff), on the context record C (ctx.mjs).
// The reference's Maps by edge key and by cell key are tables here: an edge is the index land_edge_idx (2 * the left or upper cell, + 1 for
// a south edge), a cell its world index.
//   land_trails_make(C)                    copies the realm's trail lists and bridges out of C.W.R and lays the tables:
//        tr_nl, tr_start[i], tr_count[i], tr_cells list i is tr_cells[tr_start[i] .. + tr_count[i]) (world cells), in the reference's order
//        tr_by_start[NR + 1], tr_by_t, tr_by_k the lists through a cell c: entries tr_by_start[c] .. tr_by_start[c + 1] of (list, place in
//        it), in the order the lists run
//        tr_bp[e] the port offset the far bank of a bridge takes from the near bank's edge e, -1 where the edge is no far bank
//        tr_bk[e]                                         1 where e is a bank edge of a bridge (either end)
//        tr_bb_br[e], tr_bb_end[e] the bridge and its end (0: the first bank, 1: the last) whose bank edge e is, -1 where none
//        tr_nb, tr_br_a, tr_br_b, tr_br_n, tr_br_cells, tr_br_axis the bridges: the bank cells, the span's cells (br_n of them, br_cells[2
//        b ..]) and its axis (1 east-west, else 2)
//   land_edge_idx(px, py, qx, qy)          the edge between two neighbour cells
//   land_port_off(C, px, py, qx, qy) the port's offset along the edge between p and q: the hashed one, except at a far bank of a bridge,
//   whose bank shares the first bank's
//   land_port_tiles(C, px, py, qx, qy, slide, out) the two tiles the edge is crossed by, slide tiles along it from the offset: out = [x on
//   p's side, y, x on q's side, y]
import { RW, NR } from './realm-k.mjs';
import { port_at } from './region-hash.mjs';
import { SIZE } from './roads-k.mjs';
import { CW, CH } from './levels-k.mjs';

export function land_trails_arrays(C) {
  C.tr_nl = 0;
  C.tr_start = new Int32Array(SIZE.LISTS);
  C.tr_count = new Int32Array(SIZE.LISTS);
  C.tr_cells = new Int32Array(SIZE.LIST_CELLS);
  C.tr_by_start = new Int32Array(NR + 1);
  C.tr_by_t = new Int32Array(SIZE.LIST_CELLS);
  C.tr_by_k = new Int32Array(SIZE.LIST_CELLS);
  C.tr_bp = new Int16Array(2 * NR);
  C.tr_bk = new Uint8Array(2 * NR);
  C.tr_bb_br = new Int16Array(2 * NR);
  C.tr_bb_end = new Int8Array(2 * NR);
  C.tr_nb = 0;
  C.tr_br_a = new Int32Array(SIZE.BRIDGES);
  C.tr_br_b = new Int32Array(SIZE.BRIDGES);
  C.tr_br_n = new Uint8Array(SIZE.BRIDGES);
  C.tr_br_cells = new Int32Array(SIZE.BRIDGES * 2);
  C.tr_br_axis = new Uint8Array(SIZE.BRIDGES);
}

export function land_edge_idx(px, py, qx, qy) {
  if (py === qy) return 2 * (py * RW + Math.min(px, qx));
  return 2 * (Math.min(py, qy) * RW + px) + 1;
}

// The lists through each cell: counted, then laid in the order the lists run (a stable fill).
function lay_by(C) {
  const start = C.tr_by_start;
  start.fill(0);
  let total = 0;
  for (let i = 0; i < C.tr_nl; i++) {
    for (let k = 0; k < C.tr_count[i]; k++) start[C.tr_cells[C.tr_start[i] + k] + 1]++;
    total += C.tr_count[i];
  }
  for (let c = 0; c < NR; c++) start[c + 1] += start[c];
  for (let i = 0; i < C.tr_nl; i++) {
    for (let k = 0; k < C.tr_count[i]; k++) {
      const c = C.tr_cells[C.tr_start[i] + k];
      const at = start[c]++;
      C.tr_by_t[at] = i;
      C.tr_by_k[at] = k;
    }
  }
  for (let c = NR; c > 0; c--) start[c] = start[c - 1];
  start[0] = 0;
  return total;
}

// A bridge's two banks: the bank edge of each end and the far bank's port offset, taken from the near bank's edge.
function lay_bridge(C, b) {
  const a = C.tr_br_a[b];
  const z = C.tr_br_b[b];
  const n = C.tr_br_n[b];
  const first = C.tr_br_cells[b * 2];
  const last = C.tr_br_cells[b * 2 + n - 1];
  const e0 = land_edge_idx(a % RW, (a / RW) | 0, first % RW, (first / RW) | 0);
  const e1 = land_edge_idx(last % RW, (last / RW) | 0, z % RW, (z / RW) | 0);
  const horiz = ((a / RW) | 0) === ((first / RW) | 0);
  C.tr_bk[e0] = 1;
  C.tr_bk[e1] = 1;
  C.tr_bb_br[e0] = b;
  C.tr_bb_end[e0] = 0;
  C.tr_bb_br[e1] = b;
  C.tr_bb_end[e1] = 1;
  const ax = a % RW;
  const ay = (a / RW) | 0;
  const fx = first % RW;
  const fy = (first / RW) | 0;
  C.tr_bp[e1] = horiz ? port_at(C.seed, Math.min(ax, fx), ay, false) : port_at(C.seed, ax, Math.min(ay, fy), true);
}

export function land_trails_make(C) {
  const R = C.W.R;
  C.tr_nl = R.nlists;
  C.tr_start.set(R.ls_start.subarray(0, R.nlists));
  C.tr_count.set(R.ls_count.subarray(0, R.nlists));
  C.tr_cells.set(R.ls_cells.subarray(0, R.ncells));
  lay_by(C);
  C.tr_bp.fill(-1);
  C.tr_bk.fill(0);
  C.tr_bb_br.fill(-1);
  C.tr_bb_end.fill(-1);
  C.tr_nb = R.nbridges;
  C.tr_br_a.set(R.br_a.subarray(0, R.nbridges));
  C.tr_br_b.set(R.br_b.subarray(0, R.nbridges));
  C.tr_br_n.set(R.br_n.subarray(0, R.nbridges));
  C.tr_br_cells.set(R.br_cells.subarray(0, R.nbridges * 2));
  C.tr_br_axis.set(R.br_axis.subarray(0, R.nbridges));
  for (let b = 0; b < C.tr_nb; b++) lay_bridge(C, b);
}

export function land_port_off(C, px, py, qx, qy) {
  const bp = C.tr_bp[land_edge_idx(px, py, qx, qy)];
  if (bp !== -1) return bp;
  return py === qy ? port_at(C.seed, Math.min(px, qx), py, false) : port_at(C.seed, px, Math.min(py, qy), true);
}

export function land_port_tiles(C, px, py, qx, qy, slide, out) {
  const off = land_port_off(C, px, py, qx, qy) + slide;
  if (py === qy) {
    const east = qx > px;
    const bx = (Math.min(px, qx) + 1) * CW;
    const y = py * CH + off;
    out[0] = east ? bx - 1 : bx;
    out[1] = y;
    out[2] = east ? bx : bx - 1;
    out[3] = y;
    return;
  }
  const down = qy > py;
  const by = (Math.min(py, qy) + 1) * CH;
  const x = px * CW + off;
  out[0] = x;
  out[1] = down ? by - 1 : by;
  out[2] = x;
  out[3] = down ? by : by - 1;
}

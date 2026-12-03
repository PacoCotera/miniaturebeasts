// The stairs and the coast a place sees (reference gen7/place.mjs:154-221: stairsOf, coastEdges), on the context record C (ctx.mjs). The
// trails and the ports are ctx-trails.mjs.
//   land_stairs_make(C) the stairs of the realm, one for each crossing of every region, in the reference's order: st_ax, st_ay (the cell
//   A), st_bx, st_by (the cell B: south of A,
//                                          or east of it), st_south (1 for a south edge), st_upper_a (A is the higher), st_port, st_kind
//                                          (STAIR_*); st_n of them
//   land_stair_wayup(C, i, out) the way up of a south stair (the reference's lazy `wayup`): 1 and out[0] = x, out[1] = y (2 wide, 1 tall),
//   else 0; a stair of another kind has none
//   land_coast_edges(C, gx, gy, out) the three edges of the shore band at a tile, in tiles from the border line: out = [where deep water
//   ends, the waterline, where the beach ends]
//                                          (Int32Array 3). Each is a function of the tile's place along the coast, read in blocks of
//                                          EDGE_RUN rows from slow noise; a cache of one slot a
//                                          side and block, which never changes an answer
import { MW, MH, ATLAS } from './realm-k.mjs';
import { simplex_at } from './simplex.mjs';
import { land_coast_side } from './levels-coast.mjs';
import { land_find_wayup } from './levels-cell.mjs';
import { port_offset } from './region-hash.mjs';
import { CROSS_SOUTH } from './region-k.mjs';
import { SHORE_SHALLOW } from './shore.mjs';
import { land_cell_idx } from './ctx-cells.mjs';
import { STAIRS_CAP, STAIR_SOUTH, STAIR_NORTH, STAIR_EW, EDGE_RUN, EDGE_SLOW } from './ctx-k.mjs';

const CE_BLOCKS = 1000;   // the blocks of a side the coast cache keeps (a side is at most 2,800 tiles long: 934 blocks)

export function land_ways_arrays(C) {
  C.st_n = 0;
  C.st_ax = new Int32Array(STAIRS_CAP);
  C.st_ay = new Int32Array(STAIRS_CAP);
  C.st_bx = new Int32Array(STAIRS_CAP);
  C.st_by = new Int32Array(STAIRS_CAP);
  C.st_south = new Uint8Array(STAIRS_CAP);
  C.st_upper_a = new Uint8Array(STAIRS_CAP);
  C.st_port = new Int32Array(STAIRS_CAP);
  C.st_kind = new Uint8Array(STAIRS_CAP);
  C.ce_have = new Uint8Array(4 * CE_BLOCKS);
  C.ce_deep = new Uint8Array(4 * CE_BLOCKS);
  C.ce_beach = new Uint8Array(4 * CE_BLOCKS);
  C.ce_side = new Int32Array(2);
}

function stair_at(C, G, j) {
  const c = G.cross_c[j];
  const south = G.cross_side[j] === CROSS_SOUTH;
  const i = C.st_n++;
  const X = G.ax * MW + (c % MW);
  const Y = G.ay * MH + ((c / MW) | 0);
  C.st_ax[i] = X;
  C.st_ay[i] = Y;
  C.st_bx[i] = south ? X : X + 1;
  C.st_by[i] = south ? Y + 1 : Y;
  const lva = C.lvC[land_cell_idx(X, Y)];
  const lvb = C.lvC[land_cell_idx(C.st_bx[i], C.st_by[i])];
  C.st_south[i] = south ? 1 : 0;
  C.st_upper_a[i] = lva > lvb ? 1 : 0;
  C.st_port[i] = port_offset(C.seed, G.ax, G.ay, 2 * c + (south ? 1 : 0));
  C.st_kind[i] = south ? (lva > lvb ? STAIR_SOUTH : STAIR_NORTH) : STAIR_EW;
}

export function land_stairs_make(C) {
  C.st_n = 0;
  for (let s = 0; s < ATLAS * ATLAS; s++) {
    const G = C.W.regions[s];
    for (let j = 0; j < G.ncross; j++) stair_at(C, G, j);
  }
}

export function land_stair_wayup(C, i, out) {
  if (C.st_kind[i] !== STAIR_SOUTH) return 0;
  return land_find_wayup(C.V, C.st_ax[i], C.st_ay[i], C.st_port[i], 0, out);
}

export function land_coast_edges(C, gx, gy, out) {
  land_coast_side(gx, gy, C.ce_side);
  const side = C.ce_side[1];
  const s = side < 2 ? gy : gx;
  const blk = Math.floor(s / EDGE_RUN);
  const at = side * CE_BLOCKS + blk;
  const kept = blk >= 0 && blk < CE_BLOCKS;
  if (kept && C.ce_have[at]) {
    out[0] = C.ce_deep[at];
    out[1] = SHORE_SHALLOW;
    out[2] = SHORE_SHALLOW + C.ce_beach[at];
    return;
  }
  const u = (blk * EDGE_RUN + EDGE_RUN / 2) / EDGE_SLOW;
  const deep = simplex_at(C.nM, u, 211 * side + 5) > 0 ? 2 : 1;
  const beach = simplex_at(C.nD, u, 97 * side + 3) > 0 ? 3 : 2;
  if (kept) {
    C.ce_have[at] = 1;
    C.ce_deep[at] = deep;
    C.ce_beach[at] = beach;
  }
  out[0] = deep;
  out[1] = SHORE_SHALLOW;
  out[2] = SHORE_SHALLOW + beach;
}

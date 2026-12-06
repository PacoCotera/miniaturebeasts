// The records of a place's plan: the plan itself (one a cache slot) and the work its building uses (one a context). Made once.
//
// The plan, key by key (reference gen7/places.mjs planOf; X, Y the realm cell, the tables in the frame's tiles, PW x PH, y * PW + x):
//   X, Y, x0, y0 (the frame's first tile in the world), land (the land code), over (what a table had no room for)
//   dest_kind (the realm's destination here: a code of roads-k.mjs ROAD_DEST_WORDS, -1 for none), dest_heart (its heart: ROAD_HEART_WORDS,
//     -1 for none), cand (the overhang's candidates, -1 when none were looked for: the reference has no key then)
//   spine (Uint8Array: 1 on the paths joining the ways in and the ways up), grass, top_grass, cliff, solid (Uint8Array),
//     dent, dsp (Float32Array: the walking distance from the ways in and from the spine, Infinity where none)
//   zone (Uint8Array ZW x ZH, the frame and ZM tiles round it: 0 free, 1 nothing tall, 2 nothing at all)
//   ways { n, x, y, w, h }: the ways up in the frame's tiles
//   entries { n, side, x, y, from, to }: the ways in that walk (side: SIDE_* of edge.mjs; x, y the tile the run's middle is on; from and
//     to the run's tiles along the side)
//   samples { n, x, y }: the tiles along the runs a heart is seen from; line { n, x, y }: the heart's sight line
//   spots, ns of them, each an index of: id (the stamp's number: ST.words), kind (STK_*), role (ROLE_*), tier (-1 for none), dest (a
//     destination kind, -1 for none), flip, x, y, w, h, ax, ay (the anchor), spine_dist, entry_dist (Float64Array: the distance to a tenth
//     of a tile; Infinity for none), cands (how many candidates it was drawn from), seen_x, seen_y (the sample a heart is seen from, -1 for
//     none), nc (its cells), which are at c_x, c_y, c_k from spot * SPOT_CELLS (c_k the cell's character code)
import { PN, ZW, ZH, WAY_CAP, ENTRY_CAP, SAMPLE_CAP, SPOT_MAX, SPOT_CELLS, LINE_CAP, NODE_CAP, PAIR_CAP, BLOCK_CAP, HEAP_CAP }
  from './plan-k.mjs';
import { CELL_LIST_CAP, LAND_W, LAND_H, LAND_M } from './cell-k.mjs';
import { heap_new } from './heap.mjs';
import { sites_list } from './decor.mjs';
import { cands_new } from './plan-heart.mjs';

function list_of(cap, keys) {
  const L = { n: 0 };
  for (const k of keys) L[k] = new Int32Array(cap);
  return L;
}

function spots_new() {
  const S = SPOT_MAX * SPOT_CELLS;
  return {
    ns: 0, id: new Int32Array(SPOT_MAX), kind: new Uint8Array(SPOT_MAX), role: new Uint8Array(SPOT_MAX), tier: new Int8Array(SPOT_MAX),
    dest: new Int8Array(SPOT_MAX), flip: new Uint8Array(SPOT_MAX), x: new Int32Array(SPOT_MAX), y: new Int32Array(SPOT_MAX),
    w: new Int32Array(SPOT_MAX), h: new Int32Array(SPOT_MAX), ax: new Int32Array(SPOT_MAX), ay: new Int32Array(SPOT_MAX),
    spine_dist: new Float64Array(SPOT_MAX), entry_dist: new Float64Array(SPOT_MAX), cands: new Int32Array(SPOT_MAX),
    seen_x: new Int32Array(SPOT_MAX), seen_y: new Int32Array(SPOT_MAX), nc: new Int32Array(SPOT_MAX), c_x: new Int32Array(S),
    c_y: new Int32Array(S), c_k: new Uint8Array(S),
  };
}

export function plan_new() {
  return {
    X: 0, Y: 0, x0: 0, y0: 0, land: 0, dest_kind: -1, dest_heart: -1, cand: -1, over: 0,
    spine: new Uint8Array(PN), grass: new Uint8Array(PN), top_grass: new Uint8Array(PN), cliff: new Uint8Array(PN),
    solid: new Uint8Array(PN), dent: new Float32Array(PN), dsp: new Float32Array(PN), zone: new Uint8Array(ZW * ZH),
    ways: list_of(WAY_CAP, ['x', 'y', 'w', 'h']), entries: list_of(ENTRY_CAP, ['side', 'x', 'y', 'from', 'to']),
    samples: list_of(SAMPLE_CAP, ['x', 'y']), line: list_of(LINE_CAP, ['x', 'y']), ...spots_new(),
  };
}

// The relief's record for the frame (relief.mjs `land_of`'s shape, made once): the land's raised cells are the work's own array.
function relief_new() {
  return {
    w: 0, h: 0, m: LAND_M, L: { m: LAND_M, w: LAND_W, raised: null }, lw: LAND_W, terrain: null, cliffV: -1, wus: [], faceRows: 0,
    cache: new Int8Array(LAND_W * LAND_H), cw: LAND_W, ch: LAND_H,
  };
}

// The work of one building, made once a context.
export function plan_work_new() {
  return {
    x0: 0, y0: 0, terrain: new Uint8Array(PN), top: new Uint8Array(PN), raised: new Uint8Array(LAND_W * LAND_H), flags: new Uint8Array(PN),
    A: relief_new(), fl: list_of(CELL_LIST_CAP, ['x', 'y']), walk: new Uint8Array(PN), lvl: new Uint8Array(PN), way: new Uint8Array(PN),
    sb: new Uint8Array(PN), node: new Int32Array(NODE_CAP), nnode: 0, par: new Int32Array(NODE_CAP * PN), dm: new Float32Array(PN),
    pops: new Uint8Array(PN), heap: heap_new(HEAP_CAP), pair_a: new Int32Array(PAIR_CAP), pair_b: new Int32Array(PAIR_CAP),
    pair_d: new Float32Array(PAIR_CAP), pair_ord: new Int32Array(PAIR_CAP), pair_tmp: new Int32Array(PAIR_CAP), npair: 0,
    uf: new Int32Array(NODE_CAP), srcs: new Int32Array(PN), nspine: 0, blk: list_of(BLOCK_CAP, ['x', 'y', 'w', 'h', 'gap']),
    hs: sites_list(), over: 0, seed: 0, X: 0, Y: 0, land: 0, ST: null, bx: 0, by: 0, heart_kind: 0, level: 0, ey: 0,
    hc: cands_new(PN), fb: cands_new(PN),
  };
}

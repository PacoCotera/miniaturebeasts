// The region record `land_region` fills (the 30 keys of the reference's G) and its scratch.
//   seed, ax, ay (the slot), biome (a code of biome.mjs), gen (7), attempt (tries of the slot)
//   land, ford, island, level, wk, comp, coast (bytes a cell), edge (bytes an edge: EDGE_*), wbody (the water body of a cell, -1 for
// none; bodies are numbered by their lowest cell)
//   cross_c / cross_side (the stairs, ncross of them, by edge order: the cell and CROSS_EAST / CROSS_SOUTH; the kind is always a ramp)
//   gate, mouth, deep, swim (cells, -1 for none), swim_dir (a side code, -1 for none)
//   spawns (nsp), glow (nglow), start_sites (nss): cells; beacons (bc_list, nbc, bc_mark) and depots (dp_list, ndp, dp_mark) in the
// order they were added
//   border: for side k (BK arrays) entry i at k * BORDER_LEN + i: bd_land, bd_level, bd_ford (this region's cell), bd_has (a neighbour
// region), bd_oland, bd_olevel, bd_oford, bd_kind (BK_*)
//   stranded, zones_joined, lost, nfails / fails (FAIL_* codes in the order they were first found)
// Fields that the edge model reads and a region does not have are null (wade, scree, bank, bank_set).
import { NC, NE, SPAWN_MAX, POOL_MAX, BORDER_LEN } from './region-k.mjs';
import { zones_new } from './realm-level.mjs';
import { rng_new } from './region-hash.mjs';

export function region_work_new() {
  return {
    rng: rng_new(), q: new Int32Array(NC), seen: new Int32Array(NC), size: new Int32Array(NC), hb: new Uint8Array(NC),
    ok_seen: new Int32Array(NC), ok_q: new Int32Array(NC), ok_stamp: 0, pass: new Uint8Array(NC), Z: zones_new(NC),
    nb: new Int32Array(16), isl: new Int32Array(NC), nisl: 0,
    n: 0, cd_i: new Int32Array(NE), cd_key: new Float64Array(NE), order: new Int32Array(NE), tmp: new Int32Array(NE),
    up: new Int32Array(NC), up_all: new Int32Array(NC), pool: new Int32Array(NC), sort_key: new Float64Array(NE),
    sort_aux: new Int32Array(NC),
    cand: new Int32Array(NE), ncand: 0, near: new Int32Array(NC), sh: new Int32Array(NC),
  };
}

export function land_region_new() {
  return {
    seed: 0, ax: 0, ay: 0, biome: 0, gen: 7, attempt: 0,
    land: new Uint8Array(NC), ford: new Uint8Array(NC), island: new Uint8Array(NC), level: new Uint8Array(NC), wk: new Uint8Array(NC),
    comp: new Uint8Array(NC), coast: new Uint8Array(NC), edge: new Uint8Array(NE), wbody: new Int32Array(NC), nbodies: 0,
    ncross: 0, cross_c: new Int32Array(NE), cross_side: new Uint8Array(NE),
    gate: -1, mouth: -1, deep: -1, swim: -1, swim_dir: -1,
    nsp: 0, spawns: new Int32Array(SPAWN_MAX), nglow: 0, glow: new Int32Array(SPAWN_MAX), nss: 0, start_sites: new Int32Array(NC),
    nbc: 0, bc_list: new Int32Array(NC), bc_mark: new Uint8Array(NC), ndp: 0, dp_list: new Int32Array(POOL_MAX),
    dp_mark: new Uint8Array(NC),
    bd_land: new Uint8Array(4 * BORDER_LEN), bd_level: new Uint8Array(4 * BORDER_LEN), bd_ford: new Uint8Array(4 * BORDER_LEN),
    bd_has: new Uint8Array(4 * BORDER_LEN), bd_oland: new Uint8Array(4 * BORDER_LEN), bd_olevel: new Uint8Array(4 * BORDER_LEN),
    bd_oford: new Uint8Array(4 * BORDER_LEN), bd_kind: new Uint8Array(4 * BORDER_LEN),
    stranded: 0, zones_joined: 0, lost: 0, nfails: 0, fails: new Uint8Array(16), fail_mask: 0,
    wade: null, scree: null, bank: null, bank_set: null, w: region_work_new(),
  };
}

// A fail is added once, in the order it was first found (the reference's [...new Set(bad)]).
export function region_fail(G, code) {
  if ((G.fail_mask >> code) & 1) return;
  G.fail_mask |= 1 << code;
  G.fails[G.nfails++] = code;
}

// Swaps two region records' contents by reference: the caller's arrays hold the records.
export function region_swap(regions, i, other, j) {
  const t = regions[i];
  regions[i] = other[j];
  other[j] = t;
}

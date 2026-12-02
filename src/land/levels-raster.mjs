// The raster passes of the levels (gen7/levels.mjs:211-719), as one scratch record and the modules that work in it. A raster is W x H
// bytes (1 raised, 0 low, tile (x, y) at
// y * W + x); a pass takes the record S that raster_new(maxw, maxh) made, which holds every work array (the reference makes them anew in
// each call), and rasters no bigger
// than maxw x maxh. The caller holds the record; no pass keeps anything in it between calls that the next one reads.
//   levels-raster-bits.mjs    the element, bit rows, opening and closing (whole and near a change)
//   levels-raster-pat.mjs     the lean test, P4 P5 P6 (patterns), P3 (small hills and hollows)
//   levels-raster-clean.mjs   the cleanup, the cleanup kept near an edit
//   levels-raster-viol.mjs    the local shape checks of an edit
//   levels-raster-gaps.mjs    the blocking tiles, the one-wide gaps
//   levels-raster-bumps.mjs   bumps and notches under 2 tiles
//   levels-raster-left.mjs    what the held sites and the pockets leave
//   levels-raster-walk.mjs    the walk's parts, the components, the blob of a component
import { BUMP_MAX, BUMP_ACC } from './levels-raster-bumps.mjs';

export { raster_elem, raster_open_close, raster_open_close_near } from './levels-raster-bits.mjs';
export { bits_pack, bits_unpack, bits_repad, bits_stage } from './levels-raster-bits.mjs';
export { raster_lean_at, raster_fix_patterns, raster_drop_small } from './levels-raster-pat.mjs';
export { raster_relock, raster_has_lip, raster_foot_room } from './levels-raster-pat.mjs';
export { raster_cleanup, raster_reclean_near } from './levels-raster-clean.mjs';
export { raster_viol_at, raster_viol_box } from './levels-raster-viol.mjs';
export { raster_blocked_at, raster_blocked_edge, raster_gaps_box, raster_fix_gaps } from './levels-raster-gaps.mjs';
export { raster_flatten_bumps } from './levels-raster-bumps.mjs';
export { raster_fix_left } from './levels-raster-left.mjs';
export { raster_walk_parts, raster_components, raster_comps_new, raster_blob_of } from './levels-raster-walk.mjs';

const BLOCK = 16;
const PAD_BITS = 62;
const SET_LEN = 6;
const SETS = 64;
const TRIES = 2 * BUMP_MAX + 1;

function bits_arrays(S, maxw, maxh) {
  const ww = (maxw + PAD_BITS + 31) >> 5;
  const blocks = Math.ceil(maxw / BLOCK) * Math.ceil(maxh / BLOCK);
  S.E = { w: 0, h: 0 };
  S.ba = new Int32Array(maxh * ww);
  S.bt = new Int32Array(maxh * ww);
  S.bone = new Int32Array(maxh * ww);
  S.bzero = new Int32Array(maxh * ww);
  S.bv = new Int32Array((maxh + PAD_BITS) * ww);
  S.bx = new Int32Array(blocks * 4);
  S.bmap = new Int32Array(blocks);
}

function pattern_arrays(S, maxn, maxh) {
  S.d4 = new Uint8Array(maxn);
  S.d5 = new Uint8Array(maxn);
  S.d6 = new Uint8Array(maxn);
  S.f4 = new Uint8Array(maxh);
  S.f5 = new Uint8Array(maxh);
  S.f6 = new Uint8Array(maxh);
  S.froom = 0;
  S.seen = new Uint8Array(maxn);
  S.q = new Int32Array(maxn);
  S.edge = 0;
}

function clean_arrays(S, maxw, maxh) {
  const maxn = maxw * maxh;
  S.ra = new Uint8Array(maxn);
  S.rb = new Uint8Array(maxn);
  S.rc = new Uint8Array(maxn);
  S.co = new Uint8Array(maxn);
  S.kn = new Uint8Array(maxn);
  S.base = new Uint8Array(maxn);
  S.rn = new Uint8Array(maxn);
  S.rh = new Uint8Array(maxn);
  S.rnear = new Uint8Array(maxn);
  S.cr = new Uint8Array(maxn);
  S.cl = new Uint8Array(maxn);
  S.oc = new Uint8Array(maxn);
  S.cur = S.ra;
  S.prev = S.rb;
  S.nxt = S.rc;
  S.known = 0;
  S.flip = new Int32Array(maxn);
  S.cnt = new Int32Array(Math.max(maxw, maxh) + 1);
}

function gap_arrays(S, maxw, maxh) {
  S.gp = new Int32Array((maxw + 1) * (maxh + 1));
  S.gbl = new Uint8Array(maxw * maxh);
  S.gb = new Uint8Array(256 * 256);
  S.gsx = new Int32Array(SETS * SET_LEN);
  S.gsy = new Int32Array(SETS * SET_LEN);
  S.gsl = new Int32Array(SETS);
  S.gn = 0;
  S.gxa = 0;
  S.gxb = 0;
  S.gya = 0;
  S.gyb = 0;
}

function left_arrays(S) {
  S.cs = new Int32Array(32);
  S.fill = new Int32Array(8);
  S.tset = new Int32Array(8);
  S.pick = new Int32Array(8);
  S.bx6 = new Int32Array(4);
  S.csn = 0;
  S.fn = 0;
  S.near = -1;
  S.best = 0;
  S.pick_n = 0;
  S.search = 0;
}

function bump_arrays(S, maxn) {
  S.br = new Uint8Array(maxn);
  S.bt_i = new Int32Array(TRIES * BUMP_MAX);
  S.bt_to = new Uint8Array(TRIES * BUMP_MAX);
  S.bt_n = new Int32Array(TRIES);
  S.bt_dir = new Int32Array(TRIES);
  S.bbox = new Int32Array(4);
  S.ac_i = new Int32Array(BUMP_ACC * BUMP_MAX);
  S.ac_to = new Uint8Array(BUMP_ACC * BUMP_MAX);
  S.ac_len = new Int32Array(BUMP_ACC);
  S.ac_box = new Int32Array(BUMP_ACC * 4);
  S.ac_before = new Int32Array(BUMP_ACC);
  S.made = new Int32Array(BUMP_ACC);
  S.ac_n_total = 0;
  S.bump_over = 0;
}

// The scratch record for rasters up to maxw x maxh tiles.
export function raster_new(maxw, maxh) {
  const S = { maxw, maxh };
  bits_arrays(S, maxw, maxh);
  pattern_arrays(S, maxw * maxh, maxh);
  clean_arrays(S, maxw, maxh);
  gap_arrays(S, maxw, maxh);
  left_arrays(S);
  bump_arrays(S, maxw * maxh);
  return S;
}

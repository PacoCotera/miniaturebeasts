// What a plan adds to a cell's land (reference gen7/places.mjs:349-374 contentOf): the wall props, the heart slab, the shelter, roof and
// bare
// tiles, the find slots, the heart patches and the landmark; made from the plan, as the plan holds them.
//   land_content_new(R, ST)       the record the content is made into (once a context): R the decor's rules record (decor_rules), ST the
//                                 plan's stamps (land_stamps_make; its words name the patch noise)
//   land_content(P, seed, out)    the content of the plan P (a plan that is no null) into out
// out: nprop with prop_kind (a decor kind code, or CK_SPLIT_STONE), prop_x, prop_y, prop_fam (FAM_*), prop_spot (the spot's index);
//   npiece with piece_x, piece_y, piece_w, piece_spot (the heart slab: one piece a spot, on its left tile);
//   nshelter / shelter_x, shelter_y; nroof / roof_x, roof_y; nbare / bare_x, bare_y;
//   nslot with slot_k (the letter's code), slot_x, slot_y, slot_spot, slot_heart; the order they are filled in is slot_ord (SLOT_RANK
//   first,
//     the heart's first, then the row, then the column);
//   npatch with patch_kind (PATCH_*), patch_x, patch_y, patch_w, patch_h (the footprint), patch_n tiles at patch_tx, patch_ty from
//     patch * PATCH_TILES;
//   lm_x, lm_y (the landmark tile, -1 for none). The reference's `spots` copy is the plan's own spots.
import { SPOT_MAX, SPOT_CELLS, STK_BED, STK_CRAMPED, STK_NOOK, STK_SPLIT, ROLE_HEART, PN } from './plan-k.mjs';
import { hash_wallkind } from './plan-hash.mjs';
import { land_patch } from './content-patch.mjs';
import { num_sort } from './num.mjs';
import { FAM_ROCKS, FAM_STUMPS, FAM_LANDMARK, K_STUMP } from './decor-k.mjs';
import { CK_SPLIT_STONE, CONTENT_CELLS, PATCH_MAX, PATCH_TILES, PATCH_BED, PATCH_BED_TOP, PATCH_SPLIT, PATCH_SPLIT_TOP, CH_WALL, CH_SLAB,
  CH_LANDMARK, CH_SHELTER, CH_ROOF, CH_BARE, SLOT_RANK } from './content-k.mjs';

const LAND_WOOD = 3;
const LAND_POND = 1;

function kinds_make(R) {
  const rocks = 2 * R.shapeN;
  const all = new Int32Array(rocks);
  const pond = new Int32Array(rocks);
  let ponds = 0;
  for (let i = 0; i < rocks; i++) {
    all[i] = R.rockBase + i;
    if (R.words[R.rockBase + i].startsWith('boulder-d')) pond[ponds++] = R.rockBase + i;
  }
  return { all, pond: ponds > 0 ? pond.subarray(0, ponds) : all, wood: Int32Array.of(K_STUMP) };
}

function work_new(R, ST) {
  return {
    forced: new Uint8Array(PN), cand: new Int32Array(PN), cv: new Float64Array(PN), mask: new Uint8Array(PN), best: new Uint8Array(PN),
    cut: new Int32Array(400), ncut: 0, nc: 0, tx: null, ty: null, n: 0, raised: 0, words: ST.words, seed: 0, X: 0, Y: 0, id: '',
    ax: Int8Array.of(1, 0), ay: Int8Array.of(0, 1), kinds: kinds_make(R),
  };
}

export function land_content_new(R, ST) {
  const n = CONTENT_CELLS;
  return {
    seed: 0, nprop: 0, prop_kind: new Int32Array(n), prop_x: new Int32Array(n), prop_y: new Int32Array(n), prop_fam: new Uint8Array(n),
    prop_spot: new Uint8Array(n), npiece: 0, piece_x: new Int32Array(SPOT_MAX), piece_y: new Int32Array(SPOT_MAX),
    piece_w: new Int32Array(SPOT_MAX), piece_spot: new Int32Array(SPOT_MAX), nshelter: 0, shelter_x: new Int32Array(n),
    shelter_y: new Int32Array(n), nroof: 0, roof_x: new Int32Array(n), roof_y: new Int32Array(n), nbare: 0, bare_x: new Int32Array(n),
    bare_y: new Int32Array(n), nslot: 0, slot_k: new Uint8Array(n), slot_x: new Int32Array(n), slot_y: new Int32Array(n),
    slot_spot: new Uint8Array(n), slot_heart: new Uint8Array(n), slot_ord: new Int32Array(n), slot_tmp: new Int32Array(n),
    npatch: 0, patch_kind: new Uint8Array(PATCH_MAX), patch_x: new Int32Array(PATCH_MAX), patch_y: new Int32Array(PATCH_MAX),
    patch_w: new Int32Array(PATCH_MAX), patch_h: new Int32Array(PATCH_MAX), patch_n: new Int32Array(PATCH_MAX),
    patch_tx: new Int32Array(PATCH_MAX * PATCH_TILES), patch_ty: new Int32Array(PATCH_MAX * PATCH_TILES), lm_x: -1, lm_y: -1,
    K: work_new(R, ST),
  };
}

// The patch of the spot i: the kind of the low ground or of the raised top.
function patch_add(P, i, seed, out, low, top) {
  const K = out.K;
  const p = out.npatch;
  K.tx = out.patch_tx.subarray(p * PATCH_TILES, (p + 1) * PATCH_TILES);
  K.ty = out.patch_ty.subarray(p * PATCH_TILES, (p + 1) * PATCH_TILES);
  land_patch(P, i, seed, K);
  out.patch_kind[p] = K.raised === 1 ? top : low;
  out.patch_x[p] = P.x[i];
  out.patch_y[p] = P.y[i];
  out.patch_w[p] = P.w[i];
  out.patch_h[p] = P.h[i];
  out.patch_n[p] = K.n;
  out.npatch++;
}

function prop_add(out, kind, x, y, fam, spot) {
  const n = out.nprop++;
  out.prop_kind[n] = kind;
  out.prop_x[n] = x;
  out.prop_y[n] = y;
  out.prop_fam[n] = fam;
  out.prop_spot[n] = spot;
}

function piece_add(out, x, y, spot) {
  for (let p = 0; p < out.npiece; p++) {
    if (out.piece_spot[p] === spot) {
      out.piece_w[p] = Math.max(out.piece_w[p], x - out.piece_x[p] + 1);
      return;
    }
  }
  const p = out.npiece++;
  out.piece_x[p] = x;
  out.piece_y[p] = y;
  out.piece_w[p] = 1;
  out.piece_spot[p] = spot;
}

function slot_add(out, k, x, y, spot, heart) {
  const n = out.nslot++;
  out.slot_k[n] = k;
  out.slot_x[n] = x;
  out.slot_y[n] = y;
  out.slot_spot[n] = spot;
  out.slot_heart[n] = heart;
}

function slot_cmp(a, b, out) {
  const d = SLOT_RANK[out.slot_k[a]] - SLOT_RANK[out.slot_k[b]];
  if (d !== 0) return d;
  const h = out.slot_heart[b] - out.slot_heart[a];
  if (h !== 0) return h;
  return out.slot_y[a] - out.slot_y[b] || out.slot_x[a] - out.slot_x[b];
}

// A cell of the spot i: what it adds (a letter of no use adds nothing).
function cell_add(P, out, i, c, kinds) {
  const at = i * SPOT_CELLS + c;
  const k = P.c_k[at];
  const x = P.c_x[at];
  const y = P.c_y[at];
  if (k === CH_WALL) {
    prop_add(out, kinds[hash_wallkind(out.seed, P.X, P.Y, x, y) % kinds.length], x, y, P.land === LAND_WOOD ? FAM_STUMPS : FAM_ROCKS, i);
  } else if (k === CH_SLAB) {
    piece_add(out, x, y, i);
  } else if (k === CH_LANDMARK) {
    out.lm_x = x;
    out.lm_y = y;
    prop_add(out, CK_SPLIT_STONE, x, y, FAM_LANDMARK, i);
  } else if (k === CH_SHELTER) {
    out.shelter_x[out.nshelter] = x;
    out.shelter_y[out.nshelter++] = y;
  } else if (k === CH_ROOF) {
    out.roof_x[out.nroof] = x;
    out.roof_y[out.nroof++] = y;
  } else if (k === CH_BARE) {
    out.bare_x[out.nbare] = x;
    out.bare_y[out.nbare++] = y;
  } else if (SLOT_RANK[k] >= 0) {
    slot_add(out, k, x, y, i, P.role[i] === ROLE_HEART ? 1 : 0);
  }
}

function spot_add(P, seed, out, i, kinds) {
  const kind = P.kind[i];
  if (kind === STK_BED || kind === STK_CRAMPED || kind === STK_NOOK) patch_add(P, i, seed, out, PATCH_BED, PATCH_BED_TOP);
  else if (kind === STK_SPLIT) patch_add(P, i, seed, out, PATCH_SPLIT, PATCH_SPLIT_TOP);
  for (let c = 0; c < P.nc[i]; c++) cell_add(P, out, i, c, kinds);
}

export function land_content(P, seed, out) {
  out.seed = seed;
  out.nprop = out.npiece = out.nshelter = out.nroof = out.nbare = out.nslot = out.npatch = 0;
  out.lm_x = out.lm_y = -1;
  const ks = out.K.kinds;
  const kinds = P.land === LAND_WOOD ? ks.wood : P.land === LAND_POND ? ks.pond : ks.all;
  for (let i = 0; i < P.ns; i++) spot_add(P, seed, out, i, kinds);
  for (let i = 0; i < out.nslot; i++) out.slot_ord[i] = i;
  num_sort(out.slot_ord, out.nslot, slot_cmp, out, out.slot_tmp);
}

// The decor of a cell as the IR's lists (reference gen7/place.mjs decorIR): the props, decals, reed banks and reed clumps of the cell's
// rectangle placed in the IR's pixels (48 a tile, from the rectangle's own corner) and sorted by `byPos`: the foot's pixel row, its pixel
// column, then the kind's WORD. The word is the one place a word orders anything: a kind's rank is made once from the words' order
// (ir_kinds_new) and compared as a number.
//   ir_kinds_new(R)                     the kinds table of the decor rules R: n (the rules' words), words (theirs, then the IR's own) and
//                                       rank (the place of each word in the alphabet)
//   ir_lists_new()                      the IR's lists, made once: props, decals and their unsorted twins, the reed banks and the work
//                                       lists the decor fills
//   ir_decor_place(D, I, rect)          the decor of the tiles of rect { x0, y0, w, h } (world tiles) into I: props and decals
//                                       unsorted (pre),
//                                       the reed banks in place, the reed clumps appended to the props
//   ir_prop_add(I, kind, x, y)          one prop at the pixel (x, y), its tile, family and cluster in I.at (a set piece's wall too)
//   ir_sort(I, K)                       sorts pre into props and decals, stable
// The doubles: a prop's pixel position (a reed clump's foot is a double of the reeds module) and its cluster number.
import { num_sort } from './num.mjs';
import { decor_props_in, decor_decals_in, decor_reeds_in, decor_reed_clumps_in } from './decor.mjs';
import { props_list, decals_list, banks_list, clumps_list } from './decor-out.mjs';
import { FAM_REEDS } from './decor-k.mjs';
import { CK_WORDS } from './content-k.mjs';
import { PROP_CAP } from './hold-k.mjs';
import { IR_PROP_CAP, IR_DECAL_CAP, IR_REED_CAP, IR_CLUMP_CAP, PX, FOOT_X, FOOT_Y, REED_PX, REED_PER_TILE, REED_BANK_SIZE,
  CLUSTER_REEDS } from './ir-k.mjs';

function cmp_words(a, b, words) {
  const x = words[a];
  const y = words[b];
  return x < y ? -1 : x > y ? 1 : 0;
}

export function ir_kinds_new(R) {
  const words = R.words.concat(CK_WORDS);
  const n = words.length;
  const idx = new Int32Array(n);
  const tmp = new Int32Array(n);
  for (let i = 0; i < n; i++) idx[i] = i;
  num_sort(idx, n, cmp_words, words, tmp);
  const rank = new Int32Array(n);
  for (let i = 0; i < n; i++) rank[idx[i]] = i;
  return { n: R.words.length, words, rank };
}

function props_new(cap) {
  return { n: 0, cap, lost: 0, kind: new Int32Array(cap), x: new Float64Array(cap), y: new Float64Array(cap), tx: new Int32Array(cap),
    ty: new Int32Array(cap), fam: new Int32Array(cap), cluster: new Float64Array(cap) };
}

function decals_new(cap) {
  return { n: 0, cap, lost: 0, kind: new Int32Array(cap), x: new Int32Array(cap), y: new Int32Array(cap), tx: new Int32Array(cap),
    ty: new Int32Array(cap) };
}

export function ir_rects_new(cap) {
  return { n: 0, x: new Int32Array(cap), y: new Int32Array(cap), w: new Int32Array(cap), h: new Int32Array(cap) };
}

export function ir_lists_new() {
  const pre = props_new(IR_PROP_CAP);
  const dpre = decals_new(IR_DECAL_CAP);
  return {
    at: { tx: 0, ty: 0, fam: 0, cluster: 0 }, pre, props: props_new(IR_PROP_CAP), dpre, decals: decals_new(IR_DECAL_CAP),
    reeds: ir_rects_new(IR_REED_CAP),
    wprops: props_list(PROP_CAP), wdecals: decals_list(IR_DECAL_CAP), wbanks: banks_list(IR_REED_CAP), wclumps: clumps_list(IR_CLUMP_CAP),
    idx: new Int32Array(IR_DECAL_CAP), tmp: new Int32Array(IR_DECAL_CAP), pkey: { y: pre.y, x: pre.x, kind: pre.kind, rank: null },
    dkey: { y: dpre.y, x: dpre.x, kind: dpre.kind, rank: null },
  };
}

function cmp_pos(a, b, P) {
  if (P.y[a] !== P.y[b]) return P.y[a] - P.y[b];
  if (P.x[a] !== P.x[b]) return P.x[a] - P.x[b];
  return P.rank[P.kind[a]] - P.rank[P.kind[b]];
}

// A prop of the IR at the pixel (x, y): the tile, family and cluster it takes from I.at.
export function ir_prop_add(I, kind, x, y) {
  const L = I.pre;
  const at = I.at;
  if (L.n >= L.cap) {
    L.lost++;
    return;
  }
  const i = L.n++;
  L.kind[i] = kind;
  L.x[i] = x;
  L.y[i] = y;
  L.tx[i] = at.tx;
  L.ty[i] = at.ty;
  L.fam[i] = at.fam;
  L.cluster[i] = at.cluster;
}

function props_place(I, x0, y0) {
  const W = I.wprops;
  const at = I.at;
  I.pre.lost += W.lost;
  for (let i = 0; i < W.n; i++) {
    at.tx = W.x[i];
    at.ty = W.y[i];
    at.fam = W.fam[i];
    at.cluster = W.cluster[i];
    ir_prop_add(I, W.kind[i], (W.x[i] - x0) * PX + FOOT_X, (W.y[i] - y0) * PX + FOOT_Y);
  }
}

// A decal's foot is the tile's bottom middle, or its own pixel offset in the tile (a fleck: mx, my, px 1).
function decals_place(I, x0, y0) {
  const W = I.wdecals;
  const L = I.dpre;
  L.lost += W.lost;
  for (let i = 0; i < W.n; i++) {
    if (L.n >= L.cap) {
      L.lost++;
      continue;
    }
    const j = L.n++;
    L.kind[j] = W.kind[i];
    L.x[j] = (W.x[i] - x0) * PX + (W.px[i] === 1 ? W.mx[i] : FOOT_X);
    L.y[j] = (W.y[i] - y0) * PX + (W.px[i] === 1 ? W.my[i] : FOOT_Y);
    L.tx[j] = W.x[i];
    L.ty[j] = W.y[i];
  }
}

function reeds_place(D, I, x0, y0) {
  const SS = D.R.re.stretch;
  const B = I.wbanks;
  const R = I.reeds;
  R.n = 0;
  I.pre.lost += B.lost;
  for (let i = 0; i < B.n && R.n < R.x.length; i++) {
    R.x[R.n] = SS * B.bx[i] - x0;
    R.y[R.n] = SS * B.by[i] - y0;
    R.w[R.n] = REED_BANK_SIZE;
    R.h[R.n++] = REED_BANK_SIZE;
  }
}

// The reed beds: props with no footprint at the reed's foot, three IR pixels to one of the reeds module's.
function clumps_place(I, x0, y0) {
  const W = I.wclumps;
  const at = I.at;
  I.pre.lost += W.lost;
  at.fam = FAM_REEDS;
  at.cluster = CLUSTER_REEDS;
  for (let i = 0; i < W.n; i++) {
    at.tx = W.tx[i];
    at.ty = W.ty[i];
    ir_prop_add(I, W.kind[i], (W.px[i] - x0 * REED_PER_TILE) * REED_PX, (W.py[i] - y0 * REED_PER_TILE) * REED_PX);
  }
}

export function ir_decor_place(D, I, rect) {
  const { x0, y0, w, h } = rect;
  I.pre.n = 0;
  I.pre.lost = 0;
  decor_props_in(D, x0 - 2, y0, x0 + w + 1, y0 + h + 2, I.wprops);
  props_place(I, x0, y0);
  I.dpre.n = 0;
  I.dpre.lost = 0;
  decor_decals_in(D, x0, y0, x0 + w - 1, y0 + h - 1, I.wdecals);
  decals_place(I, x0, y0);
  decor_reeds_in(D, x0, y0, x0 + w, y0 + h, I.wbanks);
  reeds_place(D, I, x0, y0);
  decor_reed_clumps_in(D, x0, y0, x0 + w - 1, y0 + h - 1, I.wclumps);
  clumps_place(I, x0, y0);
}

function props_take(dst, src, idx) {
  dst.n = src.n;
  for (let i = 0; i < src.n; i++) {
    const j = idx[i];
    dst.kind[i] = src.kind[j];
    dst.x[i] = src.x[j];
    dst.y[i] = src.y[j];
    dst.tx[i] = src.tx[j];
    dst.ty[i] = src.ty[j];
    dst.fam[i] = src.fam[j];
    dst.cluster[i] = src.cluster[j];
  }
}

function decals_take(dst, src, idx) {
  dst.n = src.n;
  for (let i = 0; i < src.n; i++) {
    const j = idx[i];
    dst.kind[i] = src.kind[j];
    dst.x[i] = src.x[j];
    dst.y[i] = src.y[j];
    dst.tx[i] = src.tx[j];
    dst.ty[i] = src.ty[j];
  }
}

export function ir_sort(I, K) {
  I.pkey.rank = K.rank;
  I.dkey.rank = K.rank;
  for (let i = 0; i < I.pre.n; i++) I.idx[i] = i;
  num_sort(I.idx, I.pre.n, cmp_pos, I.pkey, I.tmp);
  props_take(I.props, I.pre, I.idx);
  for (let i = 0; i < I.dpre.n; i++) I.idx[i] = i;
  num_sort(I.idx, I.dpre.n, cmp_pos, I.dkey, I.tmp);
  decals_take(I.decals, I.dpre, I.idx);
}

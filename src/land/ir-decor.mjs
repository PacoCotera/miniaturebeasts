// The decor of a cell as the IR's lists (reference gen7/place.mjs decorIR): the props, decals, reed banks and reed clumps of the cell's
// rectangle placed in the IR's pixels (48 a tile, from the rectangle's own corner) and sorted by `byPos`: the foot's pixel row, its pixel
// column, then the kind's WORD. The word is the one place a word orders anything: a kind's rank is made once from the words' order
// (ir_kinds_new) and compared as a number.
//   ir_kinds_new(rules)                 the kinds table of the decor rules: n (the rules' words), words (theirs, then the IR's own) and
//                                       rank (the place of each word in the alphabet)
//   ir_lists_new()                      the IR's lists, made once: props, decals and their unsorted twins, the reed banks and the work
//                                       lists the decor fills
//   ir_decor_place(decor, lists, rect)  the decor of the tiles of rect { x0, y0, w, h } (world tiles) into the lists: props and decals
//                                       unsorted (pre),
//                                       the reed banks in place, the reed clumps appended to the props
//   ir_prop_add(lists, kind, x, y)      one prop at the pixel (x, y), its tile, family and cluster in lists.at (a set piece's wall too)
//   ir_sort(lists, kinds)               sorts pre into props and decals, stable
// The doubles: a prop's pixel position (a reed clump's foot is a double of the reeds module) and its cluster number.
import { num_sort } from './num.mjs';
import { decor_props_in, decor_decals_in, decor_reeds_in, decor_reed_clumps_in } from './decor.mjs';
import { props_list, decals_list, banks_list, clumps_list, footprint } from './decor-out.mjs';
import { FAM_REEDS } from './decor-k.mjs';
import { TV_FORD } from './terrain-k.mjs';
import { CK_WORDS } from './content-k.mjs';
import { PROP_CAP } from './hold-k.mjs';
import { IR_PROP_CAP, IR_DECAL_CAP, IR_REED_CAP, IR_CLUMP_CAP, PX, FOOT_X, FOOT_Y, REED_PX, REED_PER_TILE, REED_BANK_SIZE,
  CLUSTER_REEDS } from './ir-k.mjs';

function cmp_words(first, second, words) {
  const x = words[first];
  const y = words[second];
  return x < y ? -1 : x > y ? 1 : 0;
}

export function ir_kinds_new(rules) {
  const words = rules.words.concat(CK_WORDS);
  const count = words.length;
  const idx = new Int32Array(count);
  const tmp = new Int32Array(count);
  for (let i = 0; i < count; i++) idx[i] = i;
  num_sort(idx, count, cmp_words, words, tmp);
  const rank = new Int32Array(count);
  for (let i = 0; i < count; i++) rank[idx[i]] = i;
  return { n: rules.words.length, words, rank };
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

function cmp_pos(first, second, keys) {
  if (keys.y[first] !== keys.y[second]) return keys.y[first] - keys.y[second];
  if (keys.x[first] !== keys.x[second]) return keys.x[first] - keys.x[second];
  return keys.rank[keys.kind[first]] - keys.rank[keys.kind[second]];
}

// A prop of the IR at the pixel (x, y): the tile, family and cluster it takes from lists.at.
export function ir_prop_add(lists, kind, x, y) {
  const pre = lists.pre;
  const at = lists.at;
  if (pre.n >= pre.cap) {
    pre.lost++;
    return;
  }
  const i = pre.n++;
  pre.kind[i] = kind;
  pre.x[i] = x;
  pre.y[i] = y;
  pre.tx[i] = at.tx;
  pre.ty[i] = at.ty;
  pre.fam[i] = at.fam;
  pre.cluster[i] = at.cluster;
}

function props_place(lists, x0, y0) {
  const world_props = lists.wprops;
  const at = lists.at;
  lists.pre.lost += world_props.lost;
  for (let i = 0; i < world_props.n; i++) {
    at.tx = world_props.x[i];
    at.ty = world_props.y[i];
    at.fam = world_props.fam[i];
    at.cluster = world_props.cluster[i];
    ir_prop_add(lists, world_props.kind[i], (world_props.x[i] - x0) * PX + FOOT_X, (world_props.y[i] - y0) * PX + FOOT_Y);
  }
}

// A decal's foot is the tile's bottom middle, or its own pixel offset in the tile (a fleck: mx, my, px 1).
function decals_place(lists, x0, y0) {
  const world_decals = lists.wdecals;
  const pre = lists.dpre;
  pre.lost += world_decals.lost;
  for (let i = 0; i < world_decals.n; i++) {
    if (pre.n >= pre.cap) {
      pre.lost++;
      continue;
    }
    const j = pre.n++;
    pre.kind[j] = world_decals.kind[i];
    pre.x[j] = (world_decals.x[i] - x0) * PX + (world_decals.px[i] === 1 ? world_decals.mx[i] : FOOT_X);
    pre.y[j] = (world_decals.y[i] - y0) * PX + (world_decals.px[i] === 1 ? world_decals.my[i] : FOOT_Y);
    pre.tx[j] = world_decals.x[i];
    pre.ty[j] = world_decals.y[i];
  }
}

function reeds_place(decor, lists, x0, y0) {
  const SS = decor.R.re.stretch;
  const banks = lists.wbanks;
  const reeds = lists.reeds;
  reeds.n = 0;
  lists.pre.lost += banks.lost;
  for (let i = 0; i < banks.n && reeds.n < reeds.x.length; i++) {
    reeds.x[reeds.n] = SS * banks.bx[i] - x0;
    reeds.y[reeds.n] = SS * banks.by[i] - y0;
    reeds.w[reeds.n] = REED_BANK_SIZE;
    reeds.h[reeds.n++] = REED_BANK_SIZE;
  }
}

// The reed beds: props with no footprint at the reed's foot, three IR pixels to one of the reeds module's.
function clumps_place(lists, x0, y0) {
  const clumps = lists.wclumps;
  const at = lists.at;
  lists.pre.lost += clumps.lost;
  at.fam = FAM_REEDS;
  at.cluster = CLUSTER_REEDS;
  for (let i = 0; i < clumps.n; i++) {
    at.tx = clumps.tx[i];
    at.ty = clumps.ty[i];
    ir_prop_add(lists, clumps.kind[i], (clumps.px[i] - x0 * REED_PER_TILE) * REED_PX, (clumps.py[i] - y0 * REED_PER_TILE) * REED_PX);
  }
}

// ---- what stands on a tile a trail was run on to is not drawn (owner bug 161; the reference's decorIR `gone`) ----

const PROP_KEYS = ['kind', 'x', 'y', 'fam', 'cluster'];
const DECAL_KEYS = ['kind', 'x', 'y', 'mx', 'my', 'px'];
const PRE_DECAL_KEYS = ['kind', 'x', 'y', 'tx', 'ty'];
const CLUMP_KEYS = ['kind', 'tx', 'ty', 'px', 'py', 'water'];

// 1 when the world tile (x, y) is a tile of the rectangle a trail was run on to.
function laid_at(rect, x, y) {
  const lx = x - rect.x0;
  const ly = y - rect.y0;
  return lx >= 0 && ly >= 0 && lx < rect.w && ly < rect.h && rect.laid[ly * rect.w + lx] === 1;
}

// 1 when the prop i stands by its foot or any footprint tile on a tile laid.
// 1 when the world tile (x, y) is a tile of a crossing: a ford a road crosses, or a tile the path was laid on to its mouth.
// No tuft grows there.
function crossing_at(rect, wx, wy) {
  const lx = wx - rect.x0;
  const ly = wy - rect.y0;
  if (lx < 0 || ly < 0 || lx >= rect.w || ly >= rect.h) return false;
  const tile = ly * rect.w + lx;
  return rect.mouth[tile] === 1 || (rect.terrain[tile] === TV_FORD && rect.dry[tile] === 0);
}

function prop_gone(rect, fp, list, i) {
  if (laid_at(rect, list.x[i], list.y[i])) return true;
  footprint(list.kind[i], list.fam[i], list.x[i], list.y[i], fp);
  for (let k = 0; k < fp.n; k++) if (laid_at(rect, fp.x[k], fp.y[k])) return true;
  return false;
}

function list_move(list, keys, from, to) {
  for (let k = 0; k < keys.length; k++) list[keys[k]][to] = list[keys[k]][from];
}

// Keeps the entries of the list that stand clear of the laid tiles, in order: kind 0 the props (by foot and footprint), 1 the decals and
// flecks (by their tile), 2 the reed clumps (by their tile).
function laid_drop(decor, rect, list, kind) {
  const keys = kind === 0 ? PROP_KEYS : kind === 1 ? DECAL_KEYS : CLUMP_KEYS;
  let kept = 0;
  for (let i = 0; i < list.n; i++) {
    const gone = kind === 0 ? prop_gone(rect, decor.fp, list, i)
      : kind === 1 ? (rect.has_laid === 1 && laid_at(rect, list.x[i], list.y[i])) || crossing_at(rect, list.x[i], list.y[i])
        : laid_at(rect, list.tx[i], list.ty[i]);
    if (gone) continue;
    if (kept !== i) list_move(list, keys, i, kept);
    kept++;
  }
  list.n = kept;
}

// True when the tile (tx, ty) holds a find (a pod, fruit, stone, ...) or the landmark of the record's hold (its tiles are the record's own).
function hold_has(record, tx, ty) {
  const hold = record.S.F;
  for (let find = 0; find < hold.nfind; find++) {
    if (record.x0 + hold.find_x[find] === tx && record.y0 + hold.find_y[find] === ty) return true;
  }
  return hold.nlm === 1 && record.x0 + hold.lm_x === tx && record.y0 + hold.lm_y === ty;
}

// Drops the heather on the tile of a find or the landmark: he must still see what lies on the ground.
export function heather_clear(decor, record) {
  const list = record.L.dpre, kinds = decor.R.heatherKinds;
  let kept = 0;
  for (let decal = 0; decal < list.n; decal++) {
    if (kinds.includes(list.kind[decal]) && hold_has(record, list.tx[decal], list.ty[decal])) continue;
    if (kept !== decal) list_move(list, PRE_DECAL_KEYS, decal, kept);
    kept++;
  }
  list.n = kept;
}

export function ir_decor_place(decor, lists, rect) {
  const { x0, y0, w: width, h: height } = rect;
  lists.pre.n = 0;
  lists.pre.lost = 0;
  decor_props_in(decor, x0 - 2, y0, x0 + width + 1, y0 + height + 2, lists.wprops);
  if (rect.has_laid === 1) laid_drop(decor, rect, lists.wprops, 0);
  props_place(lists, x0, y0);
  lists.dpre.n = 0;
  lists.dpre.lost = 0;
  decor_decals_in(decor, x0, y0, x0 + width - 1, y0 + height - 1, lists.wdecals);
  laid_drop(decor, rect, lists.wdecals, 1);
  decals_place(lists, x0, y0);
  decor_reeds_in(decor, x0, y0, x0 + width, y0 + height, lists.wbanks);
  reeds_place(decor, lists, x0, y0);
  decor_reed_clumps_in(decor, x0, y0, x0 + width - 1, y0 + height - 1, lists.wclumps);
  if (rect.has_laid === 1) laid_drop(decor, rect, lists.wclumps, 2);
  clumps_place(lists, x0, y0);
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

export function ir_sort(lists, kinds) {
  lists.pkey.rank = kinds.rank;
  lists.dkey.rank = kinds.rank;
  for (let i = 0; i < lists.pre.n; i++) lists.idx[i] = i;
  num_sort(lists.idx, lists.pre.n, cmp_pos, lists.pkey, lists.tmp);
  props_take(lists.props, lists.pre, lists.idx);
  for (let i = 0; i < lists.dpre.n; i++) lists.idx[i] = i;
  num_sort(lists.idx, lists.dpre.n, cmp_pos, lists.dkey, lists.tmp);
  decals_take(lists.decals, lists.dpre, lists.idx);
}

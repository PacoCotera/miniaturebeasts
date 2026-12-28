// What the decor answers for a rectangle of tiles (the reference's decor.mjs propsIn, decalsIn, reedsIn, reedClumpsIn, footprint,
// shoreCorner): the lists, in the order the reference's loops find them. The props
// of a rectangle come sorted by foot row, column and kind's word (the reference sorts them inside propsIn); the decals, reed banks and
// clumps are not sorted here (place.mjs `decorIR` sorts the decals and props
// after). A list is a record of arrays with a count n and a capacity cap; an entry past the capacity is counted in `lost` and not kept.
import { num_sort } from './num.mjs';
import { H, U, TAG, CS, FAM_N, FAM_TREES, FAM_SHRUBS, FAM_GROUND, FAM_LANDMARK, K_HOLLOW, K_SHRUB, LMK, TERR, in_map } from './decor-k.mjs';
import { seeds_count, seed_at, seed_new } from './decor-seeds.mjs';
import { cluster_of, MEMBER_CAP } from './decor-groves.mjs';
import { shrub_at } from './decor-shrubs.mjs';
import { ground_at, ENTRY_KINDS } from './decor-ground.mjs';
import { hollow_sites_in } from './decor-hollow.mjs';
import { lmk_sites_in, lmk_clears } from './decor-landmark.mjs';
import { scatter_in } from './decor-scatter.mjs';
import { ground_decals, pebbles_pads, biome_row } from './decor-decals.mjs';
import { reed_clumps } from './reeds.mjs';

const REACH = 9;   // tiles beyond the rectangle a cluster's seed may stand and still reach into it

export function props_list(cap) {
  return { n: 0, cap, lost: 0, kind: new Int32Array(cap), x: new Int32Array(cap), y: new Int32Array(cap), fam: new Int32Array(cap),
      cluster: new Float64Array(cap) };
}

export function decals_list(cap) {
  return { n: 0, cap, lost: 0, kind: new Int32Array(cap), x: new Int32Array(cap), y: new Int32Array(cap), mx: new Int32Array(cap),
      my: new Int32Array(cap), px: new Uint8Array(cap) };
}

export function banks_list(cap) {
  return { n: 0, cap, lost: 0, bx: new Int32Array(cap), by: new Int32Array(cap) };
}

export function clumps_list(cap) {
  return { n: 0, cap, lost: 0, kind: new Int32Array(cap), tx: new Int32Array(cap), ty: new Int32Array(cap), px: new Float64Array(cap),
      py: new Float64Array(cap), water: new Uint8Array(cap) };
}

// The clumps of a stretch as the reeds module makes them (sprite number, mirror, base pixel).
export function raw_clumps_list(cap) {
  return { n: 0, cap, lost: 0, sprite: new Int32Array(cap), mirror: new Uint8Array(cap), x: new Float64Array(cap),
      y: new Float64Array(cap), water: new Uint8Array(cap) };
}

function prop_push(out, kind, x, y, fam, cluster) {
  if (out.n >= out.cap) {
    out.lost++;
    return;
  }
  const i = out.n++;
  out.kind[i] = kind;
  out.x[i] = x;
  out.y[i] = y;
  out.fam[i] = fam;
  out.cluster[i] = cluster;
}

// The members of the cluster of the seed `rec` that lie in the rectangle.
function cluster_props(D, fi, rec, x0, y0, x1, y1, out) {
  const slot = cluster_of(D, fi, rec), S = D.groves[fi].slotBufs;
  for (let m = 0; m < S.n[slot]; m++) {
    const j = slot * MEMBER_CAP + m;
    if (S.x[j] >= x0 && S.x[j] <= x1 && S.y[j] >= y0 && S.y[j] <= y1) prop_push(out, S.kind[j], S.x[j], S.y[j], fi, rec.k);
  }
}

function in_reach(rec, x0, y0, x1, y1) {
  return rec.x >= x0 - REACH && rec.x <= x1 + REACH && rec.y >= y0 - REACH && rec.y <= y1 + REACH;
}

// The members of the clusters of one family whose seeds lie within REACH of the rectangle, the members inside it.
function family_props(D, fi, x0, y0, x1, y1, out) {
  const seen = D.seen, rec = seed_new();
  seen.n = 0;
  for (let cy = Math.floor((y0 - REACH) / CS); cy <= Math.floor((y1 + REACH) / CS); cy++) {
    for (let cx = Math.floor((x0 - REACH) / CS); cx <= Math.floor((x1 + REACH) / CS); cx++) {
      const n = seeds_count(D, fi, cx, cy);
      for (let i = 0; i < n; i++) {
        seed_at(D, fi, cx, cy, i, rec);
        if (!in_reach(rec, x0, y0, x1, y1) || seen_has(seen, rec.k)) continue;
        seen.k[seen.n++] = rec.k;
        cluster_props(D, fi, rec, x0, y0, x1, y1, out);
      }
    }
  }
}

function seen_has(seen, k) {
  for (let i = 0; i < seen.n; i++) if (seen.k[i] === k) return true;
  return false;
}

function cmp_props(a, b, P) {
  if (P.y[a] !== P.y[b]) return P.y[a] - P.y[b];
  if (P.x[a] !== P.x[b]) return P.x[a] - P.x[b];
  return P.rank[P.kind[a]] - P.rank[P.kind[b]];
}

function shrub_props(D, x0, y0, x1, y1, out) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (shrub_at(D, x, y)) prop_push(out, K_SHRUB + (H(D.seed,
      TAG.SHRUB + 2, x, y, 0) % 4), x, y, FAM_SHRUBS, -2);
}

// The biome grounds' rocks (the entries that are props).
function ground_props(D, x0, y0, x1, y1, out) {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const e = ground_at(D, x, y);
      if (e >= 0 && D.R.eProp[e]) prop_push(out, D.R.eKind[e * ENTRY_KINDS + (H(D.seed, TAG.GROUND + 2, x, y, 0) % D.R.eKindN[e])], x,
          y, FAM_GROUND, -4);
    }
  }
}

function hollow_props(D, x0, y0, x1, y1, out) {
  const sites = D.sites;
  hollow_sites_in(D, x0, y0, x1, y1, sites);
  for (let i = 0; i < sites.n; i++) if (sites.x[i] >= x0 && sites.x[i] <= x1 && sites.y[i] >= y0 &&
      sites.y[i] <= y1) prop_push(out, K_HOLLOW, sites.x[i], sites.y[i], FAM_LANDMARK, -1);
}

// The Watch Stone and the Great Root inside the rectangle lmk_sites_in was asked for (cluster -6).
function landmark_props(decor, out) {
  const sites = decor.lmkSites;
  for (let i = 0; i < sites.count; i++) {
    if (sites.x[i] >= sites.left && sites.x[i] <= sites.right && sites.y[i] >= sites.top && sites.y[i] <= sites.bottom) {
      prop_push(out, sites.kind[i], sites.x[i], sites.y[i], FAM_LANDMARK, -6);
    }
  }
}

// The scrub shrubs, the biome grounds' rocks, the Hollow Tree and the Watch Stone and the Great Root (cluster -6) of the rectangle.
function other_props(D, x0, y0, x1, y1, out) {
  shrub_props(D, x0, y0, x1, y1, out);
  ground_props(D, x0, y0, x1, y1, out);
  hollow_props(D, x0, y0, x1, y1, out);
  lmk_sites_in(D, x0, y0, x1, y1);
  landmark_props(D, out);
}

// The trees a landmark clears (the Great Root's box) are left out of the list, in order: never moved.
function trees_cleared(decor, list) {
  let kept = 0;
  for (let i = 0; i < list.n; i++) {
    if (list.fam[i] === FAM_TREES && lmk_clears(decor, list.x[i], list.y[i])) continue;
    if (kept !== i) {
      list.kind[kept] = list.kind[i];
      list.x[kept] = list.x[i];
      list.y[kept] = list.y[i];
      list.fam[kept] = list.fam[i];
      list.cluster[kept] = list.cluster[i];
    }
    kept++;
  }
  list.n = kept;
}

// The props of the rectangle x0 .. x1, y0 .. y1 (tiles, inclusive): the foot tile of each, sorted by foot row, column, kind's word.
// Into `out`.
export function props_in(D, x0, y0, x1, y1, out) {
  const W = D.pwork;
  W.n = 0;
  W.lost = 0;
  for (let fi = 0; fi < FAM_N; fi++) family_props(D, fi, x0, y0, x1, y1, W);
  other_props(D, x0, y0, x1, y1, W);
  trees_cleared(D, W);
  const idx = D.pidx;
  for (let i = 0; i < W.n; i++) idx[i] = i;
  num_sort(idx, W.n, cmp_props, D.pkey, D.ptmp);
  out.n = 0;
  out.lost = W.lost;
  for (let i = 0; i < W.n; i++) prop_push(out, W.kind[idx[i]], W.x[idx[i]], W.y[idx[i]], W.fam[idx[i]], W.cluster[idx[i]]);
}

// The tiles a prop of the list stands on (the Hollow Tree: five by two; the Watch Stone: two by one; the Great Root: as the Hollow Tree):
// into `out` { n, x, y }; the sweeps stand on none.
const HOLLOW_FOOT_X = Int8Array.of(-2, -1, 0, 1, 2, -1, 0, 1);
const HOLLOW_FOOT_Y = Int8Array.of(0, 0, 0, 0, 0, -1, -1, -1);

function landmark_foot(kind, x, y, out) {
  for (const spec of LMK) {
    if (spec.kind !== kind) continue;
    for (let i = 0; i < spec.foot.length; i += 2) {
      out.x[out.n] = x + spec.foot[i];
      out.y[out.n] = y + spec.foot[i + 1];
      out.n++;
    }
    return true;
  }
  return false;
}

export function footprint(kind, fam, x, y, out) {
  out.n = 0;
  if (kind === K_HOLLOW) {
    for (let i = 0; i < HOLLOW_FOOT_X.length; i++) {
      out.x[out.n] = x + HOLLOW_FOOT_X[i];
      out.y[out.n] = y + HOLLOW_FOOT_Y[i];
      out.n++;
    }
  } else if (!landmark_foot(kind, x, y, out) && fam !== 4) {
    out.x[0] = x;
    out.y[0] = y;
    out.n = 1;
  }
}

// The tiles the props round the rectangle hold (the bitmap, OCC_CAP tiles) and the boxes of their pictures (the walls), for the decals'
// no-overlap rules. A rectangle whose bitmap would not fit is refused: answers false and counts it in the bitmap's `over`.
function occupy(D, x0, y0, x1, y1) {
  const S = D.sc, O = S.occ, P = D.pwork2, R = D.R, W = S.walls, fp = D.fp;
  O.x0 = x0 - 8;
  O.y0 = y0 - 8;
  O.w = x1 - x0 + 17;
  O.h = y1 - y0 + 18;
  if (O.w * O.h > O.bits.length) {
    O.over++;
    return false;
  }
  O.bits.fill(0, 0, O.w * O.h);
  W.n = 0;
  for (let i = 0; i < P.n; i++) {
    footprint(P.kind[i], P.fam[i], P.x[i], P.y[i], fp);
    for (let f = 0; f < fp.n; f++) O.bits[(fp.y[f] - O.y0) * O.w + fp.x[f] - O.x0] = 1;
    if (!R.md.noOverlap || !R.props.has[P.kind[i]] || W.n >= W.x.length) continue;
    W.x[W.n] = P.x[i] * 48 + 24 - R.props.ax[P.kind[i]];
    W.y[W.n] = P.y[i] * 48 + 47 - R.props.ay[P.kind[i]];
    W.w[W.n] = R.props.w[P.kind[i]];
    W.h[W.n] = R.props.h[P.kind[i]];
    W.n++;
  }
  return true;
}

// The decals of the rectangle: the meadow scatter on grass, the grounds' pieces, pebbles on sand, lily pads on open water; into `out`.
// A prop always wins: no decal meets a prop's picture.
export function decals_in(D, x0, y0, x1, y1, out) {
  props_in(D, x0 - 4, y0 - 4, x1 + 4, y1 + 5, D.pwork2);
  out.n = 0;
  out.lost = 0;
  if (!occupy(D, x0, y0, x1, y1)) return;
  scatter_in(D, x0, y0, x1, y1, out);
  ground_decals(D, x0, y0, x1, y1, out);
  pebbles_pads(D, x0, y0, x1, y1, out);
}

// ---- reed banks ----
// What a terrain is to a shore: 1 water, 2 grass or sand, 0 anything else.
function shore_kind(t) {
  if (t === TERR.WATER) return 1;
  return t === TERR.GRASS || t === TERR.SAND ? 2 : 0;
}

// The dual tile at the corner of the tiles (x-1 .. x, y-1 .. y): water with grass or sand.
export function shore_corner(D, x, y) {
  let w = false, g = false;
  for (let i = 0; i < 4; i++) {
    const kind = shore_kind(D.L.t(D.L.rec, x - 1 + (i & 1), y - 1 + (i >> 1)));
    if (kind === 0) return false;
    if (kind === 1) w = true;
    else g = true;
  }
  return w && g;
}

function stretch_has_shore(D, bx, by) {
  const SS = D.R.re.stretch;
  for (let y = by * SS; y < by * SS + SS; y++) for (let x = bx * SS; x < bx * SS + SS; x++) if (shore_corner(D, x, y)) return true;
  return false;
}

// The stretches (4 x 4 tiles, world aligned) of a rectangle of dual tiles that hold a reed bank: a share of them by biome, only where
// the stretch holds a shore. Into `out` { bx, by }.
export function reeds_in(D, x0, y0, x1, y1, out) {
  const SS = D.R.re.stretch;
  out.n = 0;
  out.lost = 0;
  for (let by = Math.floor(y0 / SS); by <= Math.floor(y1 / SS); by++) {
    for (let bx = Math.floor(x0 / SS); bx <= Math.floor(x1 / SS); bx++) {
      const cx = bx * SS + SS / 2, cy = by * SS + SS / 2;
      if (!in_map(D.L, cx, cy) || U(D.seed, TAG.REED, bx, by, 0) >= D.R.reeds[biome_row(D, cx, cy)] ||
          !stretch_has_shore(D, bx, by)) continue;
      if (out.n >= out.cap) {
        out.lost++;
        continue;
      }
      out.bx[out.n] = bx;
      out.by[out.n] = by;
      out.n++;
    }
  }
}

// The reed clumps of the stretches round the rectangle: the clumps whose base tile lies in x0 - 2 .. x1 + 2, y0 .. y1 + 3 (a reed is up
// to 34 px tall: its top hangs two tiles above its base).
export function reed_clumps_in(D, x0, y0, x1, y1, out) {
  const R = D.R, re = R.re, SS = re.stretch, banks = D.banks, raw = D.rawClumps;
  reeds_in(D, x0 - SS, y0 - SS, x1 + SS, y1 + SS, banks);
  out.n = 0;
  out.lost = 0;
  for (let r = 0; r < banks.n; r++) {
    raw.n = 0;
    reed_clumps(D.L, D.seed, R, SS * banks.bx[r], SS * banks.by[r], SS * banks.bx[r] + SS - 1, SS * banks.by[r] + SS - 1, raw);
    for (let c = 0; c < raw.n; c++) {
      const tx = Math.floor(raw.x[c] / 16), ty = Math.floor(raw.y[c] / 16);
      if (tx < x0 - re.side || tx > x1 + re.side || ty < y0 - re.above || ty > y1 + re.below) continue;
      if (out.n >= out.cap) {
        out.lost++;
        continue;
      }
      const i = out.n++;
      out.kind[i] = R.reedBase + raw.sprite[c] * 2 + raw.mirror[c];
      out.tx[i] = tx;
      out.ty[i] = ty;
      out.px[i] = raw.x[c];
      out.py[i] = raw.y[c];
      out.water[i] = raw.water[c];
    }
  }
}

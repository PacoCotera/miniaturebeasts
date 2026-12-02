// The decor of the biome grounds (the reference's decor.mjs gEntry, gBefore, groundAt; map-rules `ground`, the art director's per-100
// values): leaf litter, dry grass, short turf and scree each take pieces on
// their plain tiles (a full cell clear of every edge). One draw a tile picks at most one entry (by the entries' rates in order); of two
// candidates beside each other, corners too, the lower hash wins, so none
// ever touch. A rock entry (`prop`) blocks its tile and keeps clear of every other prop; the rest are flat decals that block nothing.
import { U, TAG, TERR, in_map } from './decor-k.mjs';
import { is_foot, near9, plain_of, way_zone } from './decor-class.mjs';
import { hollow_near } from './decor-hollow.mjs';
import { earlier } from './decor-groves.mjs';
import { cache_new, cache_get, cache_put, MISS } from './decor-cache.mjs';

const NB_X = [1, -1, 0, 0, 1, -1, 1, -1];
const NB_Y = [0, 0, 1, -1, 1, 1, -1, -1];
const CACHE_BITS = 17;
export const ENTRY_KINDS = 8;

export function ground_make() {
  return { candC: cache_new(CACHE_BITS, false), takeC: cache_new(CACHE_BITS, false) };
}

// The ground table of a ground value: 0 litter, 1 dry grass, 2 turf, 3 scree, -1 none.
function ground_of(t) {
  if (t === TERR.LITTER) return 0;
  if (t === TERR.DRY) return 1;
  if (t === TERR.TURF) return 2;
  return t === TERR.SCREE ? 3 : -1;
}

// May the tile hold ground decor at all: plain, off the lip's rows, off a way up and the Hollow Tree, a raised top one tile clear of
// the lip.
function ground_free(D, x, y) {
  return plain_of(D, x, y) && !is_foot(D, x, y) && !(D.L.t(D.L.rec, x, y) === TERR.CLIFF && near9(D, x, y, 4)) && !way_zone(D, x, y) &&
      !hollow_near(D, x, y, false) && D.L.mask(D.L.rec, x, y) < 2;
}

function entry_compute(D, x, y) {
  const R = D.R, g = in_map(D.L, x, y) ? ground_of(D.L.g(D.L.rec, x, y)) : -1;
  if (g < 0 || R.gN[g] === 0 || !ground_free(D, x, y)) return -1;
  const u = U(D.seed, TAG.GROUND, x, y, 0);
  let c = 0, r = -1;
  for (let e = R.gStart[g]; e < R.gStart[g] + R.gN[g]; e++) {
    c += R.eRate[e];
    if (u < c) {
      r = e;
      break;
    }
  }
  return r >= 0 && R.eProp[r] && earlier(D, 5, x, y) ? -1 : r;
}

// The entry the tile's draw falls in (its index in the table), or -1 (also -1 where the tile may hold none).
export function ground_entry(D, x, y) {
  const hit = cache_get(D.ground.candC, x, y);
  if (hit !== MISS) return hit;
  const r = entry_compute(D, x, y);
  cache_put(D.ground.candC, x, y, r);
  return r;
}

function g_before(D, a, b, x, y) {
  const v = U(D.seed, TAG.GROUND + 1, a, b, 0), u = U(D.seed, TAG.GROUND + 1, x, y, 0);
  return v < u || (v === u && (b < y || (b === y && a < x)));
}

// The entry the tile takes, or -1: of two candidates beside each other the lower hash takes it.
export function ground_at(D, x, y) {
  const e = ground_entry(D, x, y);
  if (e < 0) return -1;
  const hit = cache_get(D.ground.takeC, x, y);
  if (hit !== MISS) return hit === 1 ? e : -1;
  let ok = true;
  for (let i = 0; i < 8; i++) {
    const a = x + NB_X[i], b = y + NB_Y[i];
    if (ground_entry(D, a, b) >= 0 && g_before(D, a, b, x, y) && ground_at(D, a, b) >= 0) {
      ok = false;
      break;
    }
  }
  cache_put(D.ground.takeC, x, y, ok ? 1 : 0);
  return ok ? e : -1;
}

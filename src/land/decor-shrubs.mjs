// The scrub shrubs (the reference's decor.mjs shrubCand, bigShrub, smallPatchShrub, ringLoser, shrubAt): a scrub tile whose 3 x 3 is
// all scrub (a full cell off every scrub edge) may hold one by hash; of two
// candidates on neighbouring tiles (side by side) the lower hash wins, so none ever touch. Every eligible tile takes a shrub unless a
// neighbour at its side that comes before it holds one, in an order of per-tile
// hashes (a greedy maximal choice, a function of the world alone). A patch with no eligible tile (1 or 2 cells across) takes one shrub
// on its lowest-hash tile.
// Four shrubs at the sides of one open tile would shut that tile in: of such a ring the shrub that comes last in the order is left out.
import { U, TAG, TERR, in_map } from './decor-k.mjs';
import { flags_of, is_foot, near9, plain_of } from './decor-class.mjs';
import { cache_new, cache_get, cache_put, MISS } from './decor-cache.mjs';

const SIDE_X = [1, -1, 0, 0];
const SIDE_Y = [0, 0, 1, -1];
const CACHE_BITS = 16;

export function shrubs_make(R) {
  const cap = R.smallPatchMax + 8;
  return { bigC: cache_new(CACHE_BITS, false), patchC: cache_new(CACHE_BITS, false), qx: new Int32Array(cap), qy: new Int32Array(cap),
      n: 0 };
}

function shrub_cand(D, x, y) {
  return in_map(D.L, x, y) && D.L.g(D.L.rec, x, y) === TERR.SCRUB && plain_of(D, x, y) && !is_foot(D, x, y) && D.L.mask(D.L.rec, x, y) < 2;
}

function prio(D, x, y) {
  return U(D.seed, TAG.SHRUB + 1, x, y, 0);
}

// Does the tile (a, b) come before the tile (x, y) in the order of the hashes (ties by row, then column)?
function before(D, a, b, x, y) {
  const v = prio(D, a, b), u = prio(D, x, y);
  return v < u || (v === u && (b < y || (b === y && a < x)));
}

// An eligible tile is taken when no side neighbour that comes before it in the order is taken.
function big_shrub(D, x, y) {
  const hit = cache_get(D.shrubs.bigC, x, y);
  if (hit !== MISS) return hit === 1;
  let r = shrub_cand(D, x, y);
  if (r) {
    for (let i = 0; i < 4; i++) {
      const a = x + SIDE_X[i], b = y + SIDE_Y[i];
      if (shrub_cand(D, a, b) && before(D, a, b, x, y) && big_shrub(D, a, b)) {
        r = false;
        break;
      }
    }
  }
  cache_put(D.shrubs.bigC, x, y, r ? 1 : 0);
  return r;
}

function in_queue(S, x, y) {
  for (let i = 0; i < S.n; i++) if (S.qx[i] === x && S.qy[i] === y) return true;
  return false;
}

// The scrub patch of a tile (4-connected, at most smallPatchMax tiles read) into the queue; 1 when a tile of it is eligible.
function patch_read(D, x, y) {
  const S = D.shrubs, max = D.R.smallPatchMax;
  S.n = 1;
  S.qx[0] = x;
  S.qy[0] = y;
  let eligible = 0;
  for (let h = 0; h < S.n && S.n <= max; h++) {
    const px = S.qx[h], py = S.qy[h];
    if (shrub_cand(D, px, py)) eligible = 1;
    for (let i = 0; i < 4; i++) {
      const a = px + SIDE_X[i], b = py + SIDE_Y[i];
      if (!in_map(D.L, a, b) || D.L.g(D.L.rec, a, b) !== TERR.SCRUB || in_queue(S, a, b)) continue;
      S.qx[S.n] = a;
      S.qy[S.n] = b;
      S.n++;
    }
  }
  return eligible;
}

// The tile of the patch that takes its one shrub when the patch has no eligible tile: never a wall tile (water, thicket, cliff flank),
// else the lowest hash; -1 when none.
function patch_pick(D, eligible) {
  const S = D.shrubs;
  let pick = -1;
  if (eligible || S.n > D.R.smallPatchMax) return pick;
  for (let i = 0; i < S.n; i++) {
    if (flags_of(D, S.qx[i], S.qy[i]) & 1) continue;
    if (pick < 0 || before(D, S.qx[i], S.qy[i], S.qx[pick], S.qy[pick])) pick = i;
  }
  return pick;
}

// A tile of a scrub patch with no eligible tile: does it take the patch's one shrub? The answer is the same for every tile of the
// patch, so it is kept for them all.
function small_patch_shrub(D, x, y) {
  const hit = cache_get(D.shrubs.patchC, x, y);
  if (hit !== MISS) return hit === 1;
  const S = D.shrubs, pick = patch_pick(D, patch_read(D, x, y));
  for (let i = 0; i < S.n; i++) cache_put(S.patchC, S.qx[i], S.qy[i], i === pick ? 1 : 0);
  return pick === 0;
}

// The shrub of the four at the sides of the open tile (cx, cy) that comes last in the order, into `last`; 0 when one of the four is no
// shrub (or touches a trail).
function ring_last(D, cx, cy, last) {
  for (let j = 0; j < 4; j++) {
    const a = cx + SIDE_X[j], b = cy + SIDE_Y[j];
    if (!big_shrub(D, a, b) || near9(D, a, b, 4)) return 0;
    if (j === 0 || before(D, last.x, last.y, a, b)) {
      last.x = a;
      last.y = b;
    }
  }
  return 1;
}

// Of the four shrubs at the sides of one open tile that no other prop touches, the one that comes last is left out: is this tile that one?
function ring_loser(D, x, y) {
  const last = { x: 0, y: 0 };
  for (let i = 0; i < 4; i++) {
    const cx = x + SIDE_X[i], cy = y + SIDE_Y[i];
    if (!in_map(D.L, cx, cy) || (flags_of(D, cx, cy) & 1)) continue;
    if (ring_last(D, cx, cy, last) && last.x === x && last.y === y) return true;
  }
  return false;
}

// Does the tile hold a scrub shrub?
export function shrub_at(D, x, y) {
  return in_map(D.L, x, y) && D.L.g(D.L.rec, x, y) === TERR.SCRUB && !near9(D, x, y, 4) && ((big_shrub(D, x, y) &&
      !ring_loser(D, x, y)) || small_patch_shrub(D, x, y));
}

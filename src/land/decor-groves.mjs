// The clusters (the reference's decor.mjs `cluster`, `grow`, `memberKind`, `memberOf`, `earlier`): a grove, an outcrop, a pair, a drift
// of tall grass grows from its seed onto tiles of its own claim, member
// by member, each touching the cluster and none beside another, until it has its size; a cluster that cannot reach its smallest size is
// dropped whole. A later family never stands on a tile an earlier one holds.
// A ring the places keep clear takes trees from a cluster: the cluster is then made again with as many members as it would have had
// without the ring, on the nearest free ground (the regrowth).
// The members of a cluster are made when asked and kept in a cache of fixed slots by the seed's key (a slot holds the last cluster that
// hashed to it; it never changes an answer).
// A cluster's growth reads the families before it (`earlier`), so each family has its own working records: a growth of one family never
// runs inside another growth of the same family.
import { U, H, TAG, DISP, REGROW_SPARSE, FAM_N, FAM_TREES, FAM_ROCKS, FAM_STUMPS, FAM_BUSHES, FAM_SWEEPS, K_TREE_BROAD, K_TREE_AUTUMN,
    K_STUMP, K_BUSH_BIG, K_SWEEP } from './decor-k.mjs';
import { owner, owner_is, seed_clone, seed_new } from './decor-seeds.mjs';
import { stands, masked_near, pocket } from './decor-stands.mjs';

export const MEMBER_CAP = 16;
const SLOTS = 8191;
const MODE_RING = 0;       // the cluster as it stands, the places' rings counted
const MODE_FREE = 1;       // the cluster with no ring: the count to match
const MODE_WIDE = 2;       // the displaced growth beyond the cluster's own reach

export function member_buf() {
  return { n: 0, x: new Int32Array(MEMBER_CAP), y: new Int32Array(MEMBER_CAP), kind: new Int32Array(MEMBER_CAP) };
}

// The working records of the clusters of every family and the cache of finished clusters.
export function groves_make() {
  const fams = [];
  for (let f = 0; f < FAM_N; f++) {
    const slotBufs = { n: new Int32Array(SLOTS), x: new Int32Array(SLOTS * MEMBER_CAP), y: new Int32Array(SLOTS * MEMBER_CAP),
        kind: new Int32Array(SLOTS * MEMBER_CAP) };
    fams.push({ cur: seed_new(), bufs: [member_buf(), member_buf(), member_buf()], key: new Float64Array(SLOTS).fill(-1), slotBufs });
  }
  return fams;
}

// The kind of a member at a tile: a tree's kind (about one in seven of the other), a rock's shape and mirror, a stump, a bush's, a sweep's.
function member_kind(D, fi, s, x, y) {
  const seed = D.seed, R = D.R;
  if (fi === FAM_TREES) return U(seed, TAG.MEM, x, y,
      s.h) < R.gv.otherShare ? (s.kind === K_TREE_BROAD ? K_TREE_AUTUMN : K_TREE_BROAD) : s.kind;
  if (fi === FAM_ROCKS) {
    const u = U(seed, TAG.ROCK, x, y, s.h);
    let c = 0, shape = R.shapeN - 1;
    for (let n = 0; n < R.shapeN; n++) {
      c += R.shapeShare[n];
      if (u < c) {
        shape = n;
        break;
      }
    }
    return R.rockBase + shape * 2 + (H(seed, TAG.ROCK + 1, x, y, s.h) & 1);
  }
  if (fi === FAM_STUMPS) return K_STUMP;
  if (fi === FAM_BUSHES) return K_BUSH_BIG + (H(seed, TAG.MEM, x, y, s.h) % 3);
  return K_SWEEP + (H(seed, TAG.MEM + 1, x, y, s.h) % 4);
}

function buf_has(B, x, y) {
  for (let i = 0; i < B.n; i++) if (B.x[i] === x && B.y[i] === y) return true;
  return false;
}

function buf_add(D, fi, s, B, x, y) {
  B.x[B.n] = x;
  B.y[B.n] = y;
  B.kind[B.n] = member_kind(D, fi, s, x, y);
  B.n++;
}

// Is the tile in the claim of the seed s, and may a member of the family stand on it (and no earlier family hold it)? mode: see MODE_*.
function ok_at(D, fi, s, mode, x, y) {
  const inner = mode === MODE_RING ? fi !== FAM_SWEEPS : true;
  if (!owner_is(D, fi, x, y, inner, mode !== MODE_RING, s.k)) return false;
  return stands(D, fi, x, y, mode !== MODE_FREE) && !earlier(D, fi, x, y);
}

// The members of the tiles within the sweeps' one step or the other families' touching distance: may a member stand at (x, y), being
// dx, dy from member m? -1 no; 0 yes; 1 yes, and a member is near
// (within a corner): the pocket test then applies.
function candidate(D, fi, s, B, x, y, lim) {
  if ((x - s.x) * (x - s.x) + (y - s.y) * (y - s.y) > lim.reach2) return -1;
  if (fi === FAM_SWEEPS) return 0;
  let close = 0;
  for (let q = 0; q < B.n; q++) {
    const d2 = (B.x[q] - x) * (B.x[q] - x) + (B.y[q] - y) * (B.y[q] - y);
    if (d2 < lim.minD2) return -1;
    if (d2 <= 2) close = 1;
  }
  return close;
}

// Is the step (dx, dy) from a member too far to touch it: one tile for the sweeps, else the family's touching distance.
function too_far(fi, dx, dy, lim) {
  return fi === FAM_SWEEPS ? Math.abs(dx) > 1 || Math.abs(dy) > 1 : dx * dx + dy * dy > lim.touch2;
}

// The hash of the tile (x, y), a step (dx, dy) from a member, when it may be the next member and its hash is below bh; else -1.
function grow_try(D, fi, s, B, mode, lim, x, y, dx, dy, bh) {
  if (buf_has(B, x, y) || too_far(fi, dx, dy, lim)) return -1;
  const c = candidate(D, fi, s, B, x, y, lim);
  if (c < 0) return -1;
  const g = H(D.seed, TAG.GROW + fi, x, y, s.h);
  if (g >= bh) return -1;
  return !ok_at(D, fi, s, mode, x, y) || (c === 1 && pocket(D, B.x, B.y, B.n, x, y)) ? -1 : g;
}

// The next member: of the tiles within three of a member (one for the sweeps), not a member, in reach, apart from them all: the lowest
// hash that may stand. 1 and the tile in `at`, or 0.
function grow_next(D, fi, s, B, mode, lim, at) {
  let bh = Infinity, found = 0;
  for (let m = 0; m < B.n; m++) {
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const x = B.x[m] + dx, y = B.y[m] + dy, g = grow_try(D, fi, s, B, mode, lim, x, y, dx, dy, bh);
        if (g < 0) continue;
        at.x = x;
        at.y = y;
        bh = g;
        found = 1;
      }
    }
  }
  return found;
}

// The first member: the seed's own tile (a seed on water, thicket or beside a wall holds no cluster: a grove thins toward a shore
// instead of crowding onto it); a displaced cluster starts on the nearest tile
// that may hold a member.
function grow_first(D, fi, s, mode, wide, reach2, at) {
  if (ok_at(D, fi, s, mode, s.x, s.y)) {
    at.x = s.x;
    at.y = s.y;
    return 1;
  }
  if (!wide) return 0;
  const R = Math.ceil(s.rmax + DISP);
  let bd = Infinity, found = 0;
  for (let dy = -R; dy <= R; dy++) {
    for (let dx = -R; dx <= R; dx++) {
      const d = dx * dx + dy * dy;
      if (d > reach2 || d > bd) continue;
      if (!ok_at(D, fi, s, mode, s.x + dx, s.y + dy)) continue;
      bd = d;
      at.x = s.x + dx;
      at.y = s.y + dy;
      found = 1;
    }
  }
  return found;
}

// Grows one cluster of the seed s into the record B: `mode` says which tiles may hold a member, `target` how many members, `wide` the
// displaced kind of growth.
function grow(D, fi, s, B, mode, target, wide) {
  const R = D.R, i = s.b * FAM_N + fi, at = { x: 0, y: 0 };
  const lim = { reach2: wide ? s.rmaxW2 : s.rmax2, touch2: wide ? 18 : R.touchD2[fi], minD2: R.minD2[i] };
  B.n = 0;
  if (!grow_first(D, fi, s, mode, wide, lim.reach2, at)) return;
  buf_add(D, fi, s, B, at.x, at.y);
  if (fi === FAM_STUMPS) return;
  while (B.n < target && B.n < MEMBER_CAP && grow_next(D, fi, s, B, mode, lim, at)) buf_add(D, fi, s, B, at.x, at.y);
}

function buf_copy(to, from) {
  to.n = from.n;
  for (let i = 0; i < from.n; i++) {
    to.x[i] = from.x[i];
    to.y[i] = from.y[i];
    to.kind[i] = from.kind[i];
  }
}

// A cluster the ring cut: made again with as many members as it would have had without the ring (a dense biome: all of them; a sparse
// one: a share of what the ring took, rounded by the cluster's own hash).
// `B` holds the cluster as it stands, `free` and `again` are the other two working records; the result is left in B.
function regrow(D, fi, s, B, free, again) {
  grow(D, fi, s, free, MODE_FREE, s.size, false);
  if (B.n >= free.n) return;
  const want = D.R.dense[s.b] ? free.n : B.n + Math.floor((free.n - B.n) * REGROW_SPARSE + U(D.seed, TAG.MEM + 7, s.x, s.y, s.h));
  if (want <= B.n) return;
  grow(D, fi, s, again, MODE_WIDE, want, true);
  if (again.n > B.n) buf_copy(B, again);
}

// The cluster of the seed copied in cur: made into the family's slot of the cache.
function cluster_make(D, fi, s, slot) {
  const F = D.groves[fi], [B, free, again] = F.bufs, i = s.b * FAM_N + fi, R = D.R;
  grow(D, fi, s, B, MODE_RING, s.size, false);
  if (fi === FAM_TREES && masked_near(D, s)) regrow(D, fi, s, B, free, again);
  const keep = fi === FAM_SWEEPS ? Math.max(R.keep[i], 3) : R.keep[i], S = F.slotBufs;
  S.n[slot] = B.n >= keep ? B.n : 0;
  for (let q = 0; q < S.n[slot]; q++) {
    S.x[slot * MEMBER_CAP + q] = B.x[q];
    S.y[slot * MEMBER_CAP + q] = B.y[q];
    S.kind[slot * MEMBER_CAP + q] = B.kind[q];
  }
  F.key[slot] = s.k;
}

// The slot of the cache that holds the cluster of the seed O (made if not yet); its members are S.x[slot * MEMBER_CAP + i] for i below
// S.n[slot].
export function cluster_of(D, fi, O) {
  const F = D.groves[fi], slot = O.k % SLOTS;
  if (F.key[slot] === O.k) return slot;
  seed_clone(F.cur, O);
  cluster_make(D, fi, F.cur, slot);
  return slot;
}

// The kind code of the family's member on the tile, or -1.
export function member_of(D, fi, x, y) {
  if (!owner(D, fi, x, y, false, fi === FAM_TREES)) return -1;
  const slot = cluster_of(D, fi, D.own[fi]), S = D.groves[fi].slotBufs;
  for (let i = 0; i < S.n[slot]; i++) if (S.x[slot * MEMBER_CAP + i] === x &&
      S.y[slot * MEMBER_CAP + i] === y) return S.kind[slot * MEMBER_CAP + i];
  return -1;
}

// A tile an earlier family holds, or (for a prop that blocks) one beside it: no two props that block ever touch, even at a corner, so a
// ring of them cannot close a gap.
export function earlier(D, fi, x, y) {
  for (let f = 0; f < fi; f++) {
    if (fi === FAM_SWEEPS) {
      if (member_of(D, f, x, y) >= 0) return true;
      continue;
    }
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (member_of(D, f, x + dx, y + dy) >= 0) return true;
  }
  return false;
}

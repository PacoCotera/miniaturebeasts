// The Hollow Tree's sites (the reference's decor.mjs hollowSiteOf, hollowReach, hollowSitesIn, hollowSlots and the keep-off boxes): a
// site in each region of Woods or Tallwood, on a clearing of plain grass.
// A site is made per region slot, when first asked (it reads only its own slot: the search stays 8 tiles inside it), and kept in the
// slot's place of the table H (state 0 not made, 1 none, 2 a site).
// The reference's `presetSites` (the page's store of sites made elsewhere) is not ported: the port makes each site when asked, and a
// site is a function of the seed and the land alone.
import { num_round, num_cos, num_sin } from './num.mjs';
import { TERR, H, TAG, is_open } from './decor-k.mjs';
import { flags_of } from './decor-class.mjs';

const MARGIN = 8;
const RINGS = 90;
const NEAR_CAP = 9;

// The tables of the sites of a land of n slots.
export function hollow_make(n) {
  return { state: new Uint8Array(n), x: new Int32Array(n), y: new Int32Array(n), nearDone: new Uint8Array(n), nearN: new Int32Array(n),
      nearX: new Int32Array(n * NEAR_CAP), nearY: new Int32Array(n * NEAR_CAP) };
}

// The slot of an atlas place, or -1.
export function slot_find(L, ax, ay) {
  for (let i = 0; i < L.nslots; i++) if (L.sax[i] === ax && L.say[i] === ay) return i;
  return -1;
}

function is_woods(D, s) {
  return s >= 0 && D.R.woods[D.L.sbiome[s]] === 1;
}

function target_x(D, s) {
  const L = D.L;
  return Math.floor((L.sx0[s] + L.sx1[s]) / 2) + ((H(D.seed, TAG.HOLLOW, L.sax[s], L.say[s], 0) % 161) - 80);
}

function target_y(D, s) {
  const L = D.L;
  return Math.floor((L.sy0[s] + L.sy1[s]) / 2) + ((H(D.seed, TAG.HOLLOW + 1, L.sax[s], L.say[s], 0) % 221) - 110);
}

// The box where a slot's site can stand, without searching for it: the box of the search's rings round the target, inside the slot's
// 8-tile margin. out { x0, y0, x1, y1 }; 0 for a slot with no Woods.
export function hollow_reach(D, ax, ay, out) {
  const s = slot_find(D.L, ax, ay);
  if (!is_woods(D, s)) return 0;
  const L = D.L, tx = target_x(D, s), ty = target_y(D, s);
  out.x0 = Math.max(L.sx0[s] + MARGIN, tx - RINGS);
  out.y0 = Math.max(L.sy0[s] + MARGIN, ty - RINGS);
  out.x1 = Math.min(L.sx1[s] - MARGIN, tx + RINGS);
  out.y1 = Math.min(L.sy1[s] - MARGIN, ty + RINGS);
  return 1;
}

// Is the clearing's box round the tile open ground (or litter) with no solid class?
export function clearing(D, x, y) {
  const C = D.R.clearing;
  for (let dy = -C.up; dy <= C.down; dy++) {
    for (let dx = -C.left; dx <= C.right; dx++) {
      const t = D.L.t(D.L.rec, x + dx, y + dy);
      if ((!is_open(t) && t !== TERR.LITTER) || flags_of(D, x + dx, y + dy) !== 0) return false;
    }
  }
  return true;
}

export function in_margin(L, s, x, y, margin) {
  return x >= L.sx0[s] + margin && y >= L.sy0[s] + margin && x <= L.sx1[s] - margin && y <= L.sy1[s] - margin;
}

// The tile `ring` tiles from (tx, ty) at `angle`, written to `out`.
export function ring_tile(tx, ty, ring, angle, out) {
  out.x = num_round(tx + ring * num_cos(angle));
  out.y = num_round(ty + ring * num_sin(angle));
}

// The rings round the target, from its own tile out, three tiles a ring: the first tile of a ring that is inside the slot's margin and
// clear. Writes the tile to the table; 0 when none.
function site_search(D, s, out) {
  const L = D.L, tx = target_x(D, s), ty = target_y(D, s), off = (H(D.seed, TAG.HOLLOW + 2, L.sax[s], L.say[s], 0) % 100) / 100;
  const ring_at = { x: 0, y: 0 };
  for (let r = 0; r <= RINGS; r += 3) {
    const per = 8 * Math.max(r / 3, 1);
    for (let k = 0; k < per; k++) {
      const a = (2 * Math.PI * k) / per + off;
      ring_tile(tx, ty, r, a, ring_at);
      const x = ring_at.x, y = ring_at.y;
      if (!in_margin(L, s, x, y, MARGIN) || !clearing(D, x, y)) continue;
      out.x = x;
      out.y = y;
      return 1;
    }
  }
  return 0;
}

function site_make(D, s) {
  const T = D.hollow, found = { x: 0, y: 0 };
  if (is_woods(D, s) && site_search(D, s, found)) {
    T.state[s] = 2;
    T.x[s] = found.x;
    T.y[s] = found.y;
  } else {
    T.state[s] = 1;
  }
}

// The site of a slot, made if not yet: 1 and out { x, y, ax, ay }, or 0 (a slot with no clearing, or no slot).
export function hollow_site_of(D, ax, ay, out) {
  const s = slot_find(D.L, ax, ay);
  if (s < 0) return 0;
  if (D.hollow.state[s] === 0) site_make(D, s);
  if (D.hollow.state[s] !== 2) return 0;
  out.x = D.hollow.x[s];
  out.y = D.hollow.y[s];
  out.ax = ax;
  out.ay = ay;
  return 1;
}

// The sites of the slots a world box [x0, x1] x [y0, y1] touches (made if not yet), in the atlas's order: out { n, x, y, ax, ay }.
export function hollow_sites_in(D, x0, y0, x1, y1, out) {
  const L = D.L, one = { x: 0, y: 0, ax: 0, ay: 0 };
  out.n = 0;
  for (let s = 0; s < L.nslots; s++) {
    if (L.sx1[s] < x0 || L.sx0[s] > x1 || L.sy1[s] < y0 || L.sy0[s] > y1) continue;
    if (!hollow_site_of(D, L.sax[s], L.say[s], one)) continue;
    out.x[out.n] = one.x;
    out.y[out.n] = one.y;
    out.ax[out.n] = one.ax;
    out.ay[out.n] = one.ay;
    out.n++;
  }
}

// The places of the slots of Woods or Tallwood, in the atlas's order: out { n, ax, ay }.
export function hollow_slots(D, out) {
  out.n = 0;
  for (let s = 0; s < D.L.nslots; s++) {
    if (D.R.woods[D.L.sbiome[s]] !== 1) continue;
    out.ax[out.n] = D.L.sax[s];
    out.ay[out.n] = D.L.say[s];
    out.n++;
  }
}

// Can a neighbour slot's tree stand within a keep-off box of this slot? (the neighbour's reach, grown by the widest box, meets the slot)
function reach_meets(D, s, ax, ay) {
  const r = { x0: 0, y0: 0, x1: 0, y1: 0 }, L = D.L, M = D.R.keepMax;
  return hollow_reach(D, ax, ay, r) === 1 && !(r.x1 + M < L.sx0[s] || r.x0 - M > L.sx1[s] || r.y1 + M < L.sy0[s] || r.y0 - M > L.sy1[s]);
}

// The sites of a slot and the eight round it (a keep-off box never reaches further), made once a slot: into the slot's place of the tables.
function sites_of_slot(D, s) {
  const L = D.L, T = D.hollow, one = { x: 0, y: 0, ax: 0, ay: 0 };
  let n = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const ax = L.sax[s] + dx, ay = L.say[s] + dy;
      if (slot_find(L, ax, ay) < 0) continue;
      if ((dx || dy) && !reach_meets(D, s, ax, ay)) continue;
      if (!hollow_site_of(D, ax, ay, one)) continue;
      T.nearX[s * NEAR_CAP + n] = one.x;
      T.nearY[s * NEAR_CAP + n] = one.y;
      n++;
    }
  }
  T.nearN[s] = n;
  T.nearDone[s] = 1;
}

// The first slot whose box holds the tile, or -1.
function slot_of_tile(L, x, y) {
  for (let s = 0; s < L.nslots; s++) if (x >= L.sx0[s] && x <= L.sx1[s] && y >= L.sy0[s] && y <= L.sy1[s]) return s;
  return -1;
}

// The tiles other props keep off: the Hollow Tree's footprint and the tiles round it (a crown keeps two tiles from the tree's own box):
// is the tile in the box of a site near it? tree: the box of a tree.
export function hollow_near(D, x, y, tree) {
  const s = slot_of_tile(D.L, x, y);
  if (s < 0) return false;
  if (!D.hollow.nearDone[s]) sites_of_slot(D, s);
  const T = D.hollow, B = tree ? D.R.keepTree : D.R.keepOther;
  for (let i = 0; i < T.nearN[s]; i++) {
    const hx = T.nearX[s * NEAR_CAP + i], hy = T.nearY[s * NEAR_CAP + i];
    if (x >= hx - B.left && x <= hx + B.right && y >= hy - B.up && y <= hy + B.down) return true;
  }
  return false;
}

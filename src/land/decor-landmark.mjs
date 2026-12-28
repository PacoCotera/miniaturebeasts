// The sites of the landmarks the pin does not have: the Watch Stone on a knoll's top in the Hills (biome downs) and the Great Root deep in
// the Tallwood. A land (an atlas slot of the biome) has one of each at most, found as the Hollow Tree's is (decor-hollow.mjs): a target
// by hash, then rings round it, the first tile whose ground is fit. It is made when first asked and kept in the table D.lmk (state 0 not
// made, 1 none, 2 a site); a slot of another biome has none. A site is a function of the seed and the land alone.
// A site keeps LMK_MARGIN tiles from its slot's border, more than any keep-off box reaches, so no box crosses into another land: what a
// neighbour land draws is never changed by a site here.
import { num_round, num_cos, num_sin } from './num.mjs';
import { TERR, H, TAG, LMK, LMK_MARGIN, is_open } from './decor-k.mjs';
import { flags_of, way_zone } from './decor-class.mjs';
import { slot_find, hollow_near } from './decor-hollow.mjs';
import { CW, CH } from './levels-k.mjs';

const RINGS = 150;
const KINDS = LMK.length;
const DEEP_STEP = 2;

// The tables of the sites of a land of n slots: for the slot s and the kind k, the place s * KINDS + k.
export function lmk_make(n) {
  return { state: new Uint8Array(n * KINDS), x: new Int32Array(n * KINDS), y: new Int32Array(n * KINDS) };
}

function target_x(D, s, k) {
  const L = D.L;
  return Math.floor((L.sx0[s] + L.sx1[s]) / 2) + ((H(D.seed, TAG.LMK + k * 3, L.sax[s], L.say[s], 0) % 161) - 80);
}

function target_y(D, s, k) {
  const L = D.L;
  return Math.floor((L.sy0[s] + L.sy1[s]) / 2) + ((H(D.seed, TAG.LMK + k * 3 + 1, L.sax[s], L.say[s], 0) % 221) - 110);
}

// Is the tile of the clearing fit: plain ground (raised ground for a knoll) of no solid class, no trail, off the places' rings and the ways up.
function tile_fit(D, K, x, y) {
  const L = D.L, t = L.t(L.rec, x, y);
  const ground = K.knoll ? t === TERR.CLIFF && is_open(L.g(L.rec, x, y)) : is_open(t) || t === TERR.LITTER;
  return ground && flags_of(D, x, y) === 0 && L.mask(L.rec, x, y) === 0 && !way_zone(D, x, y);
}

function clearing_fit(D, K, x, y) {
  const C = K.clear;
  for (let dy = -C.up; dy <= C.down; dy++) for (let dx = -C.left; dx <= C.right; dx++) if (!tile_fit(D, K, x + dx, y + dy)) return false;
  return true;
}

// Does water, sand, mud, a trail, raised ground or the cliff lie within K.deep tiles? (the wood's far inside has none.)
function wood_edge_near(D, K, x, y) {
  const L = D.L, R = K.deep;
  for (let dy = -R; dy <= R; dy += DEEP_STEP) {
    for (let dx = -R; dx <= R; dx += DEEP_STEP) {
      const t = L.t(L.rec, x + dx, y + dy);
      if (t !== TERR.GRASS && t !== TERR.LITTER && t !== TERR.DRY && t !== TERR.TURF && t !== TERR.THICKET && t !== TERR.SCRUB) return true;
    }
  }
  return false;
}

// Does the Hollow Tree's keep-off box touch the landmark's own keep-off box round the tile?
function hollow_touches(D, K, x, y) {
  const B = K.keepTree;
  for (let dy = -B.up; dy <= B.down; dy++) for (let dx = -B.left; dx <= B.right; dx++) if (hollow_near(D, x + dx, y + dy, true)) return true;
  return false;
}

// The whole picture lies inside the place (the cell): the rows below its top edge and the columns in from its sides it needs.
function inside_place(K, x, y) {
  const lx = ((x % CW) + CW) % CW, ly = ((y % CH) + CH) % CH;
  return ly >= K.below && lx >= K.side && lx <= CW - 1 - K.side;
}

function site_fit(D, s, k, x, y) {
  const L = D.L, K = LMK[k], M = LMK_MARGIN;
  if (x < L.sx0[s] + M || y < L.sy0[s] + M || x > L.sx1[s] - M || y > L.sy1[s] - M || !inside_place(K, x, y)) return false;
  return clearing_fit(D, K, x, y) && (K.deep === 0 || !wood_edge_near(D, K, x, y)) && !hollow_touches(D, K, x, y);
}

// The rings round the target, three tiles a ring: the first fit tile. Writes the tile to the table; 0 when none.
function site_search(D, s, k, out) {
  const L = D.L, tx = target_x(D, s, k), ty = target_y(D, s, k), off = (H(D.seed, TAG.LMK + k * 3 + 2, L.sax[s], L.say[s], 0) % 100) / 100;
  for (let r = 0; r <= RINGS; r += 3) {
    const per = 8 * Math.max(r / 3, 1);
    for (let i = 0; i < per; i++) {
      const a = (2 * Math.PI * i) / per + off, x = num_round(tx + r * num_cos(a)), y = num_round(ty + r * num_sin(a));
      if (!site_fit(D, s, k, x, y)) continue;
      out.x = x;
      out.y = y;
      return 1;
    }
  }
  return 0;
}

function site_make(D, s, k) {
  const T = D.lmk, i = s * KINDS + k, found = { x: 0, y: 0 };
  if (D.L.sbiome[s] === D.R.lmkBiome[k] && site_search(D, s, k, found)) {
    T.state[i] = 2;
    T.x[i] = found.x;
    T.y[i] = found.y;
  } else {
    T.state[i] = 1;
  }
}

// The state of the kind's site in the slot, made if not yet: 2 when there is one.
function site_state(D, s, k) {
  if (D.lmk.state[s * KINDS + k] === 0) site_make(D, s, k);
  return D.lmk.state[s * KINDS + k];
}

// The sites of the slots a world box [x0, x1] x [y0, y1] touches (made if not yet), by slot and kind: out { n, kind, x, y }.
export function lmk_sites_in(D, x0, y0, x1, y1, out) {
  const L = D.L;
  out.n = 0;
  for (let s = 0; s < L.nslots; s++) {
    if (L.sx1[s] < x0 || L.sx0[s] > x1 || L.sy1[s] < y0 || L.sy0[s] > y1) continue;
    for (let k = 0; k < KINDS; k++) {
      if (site_state(D, s, k) !== 2) continue;
      out.kind[out.n] = LMK[k].kind;
      out.x[out.n] = D.lmk.x[s * KINDS + k];
      out.y[out.n] = D.lmk.y[s * KINDS + k];
      out.n++;
    }
  }
}

// The site of the kind (its index in LMK) in the atlas place (ax, ay), made if not yet: 1 and out { x, y }, or 0.
export function lmk_site_of(D, k, ax, ay, out) {
  const s = slot_find(D.L, ax, ay);
  if (s < 0 || site_state(D, s, k) !== 2) return 0;
  out.x = D.lmk.x[s * KINDS + k];
  out.y = D.lmk.y[s * KINDS + k];
  return 1;
}

// The first slot whose box holds the tile, or -1.
function slot_of_tile(L, x, y) {
  for (let s = 0; s < L.nslots; s++) if (x >= L.sx0[s] && x <= L.sx1[s] && y >= L.sy0[s] && y <= L.sy1[s]) return s;
  return -1;
}

// The tiles other props keep off: the landmarks' keep-off boxes (a crown keeps further off than the rest). A box never leaves its slot.
function lmk_near(D, x, y, tree) {
  const s = slot_of_tile(D.L, x, y);
  if (s < 0) return false;
  for (let k = 0; k < KINDS; k++) {
    if (D.L.sbiome[s] !== D.R.lmkBiome[k] || site_state(D, s, k) !== 2) continue;
    const B = tree ? LMK[k].keepTree : LMK[k].keepOther, hx = D.lmk.x[s * KINDS + k], hy = D.lmk.y[s * KINDS + k];
    if (x >= hx - B.left && x <= hx + B.right && y >= hy - B.up && y <= hy + B.down) return true;
  }
  return false;
}

// Is the tile in a keep-off box of the Hollow Tree or of a landmark? tree: the box of a tree.
export function keep_near(D, x, y, tree) {
  return hollow_near(D, x, y, tree) || lmk_near(D, x, y, tree);
}

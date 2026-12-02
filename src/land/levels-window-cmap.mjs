// The reference's Maps of the levels, as tables of fixed slots (docs/land-maker-port.md rule 4).
// A cell map is a Map keyed by a cell ((X + 8) * 1000 + (Y + 8) in the reference) with the reference's clear at a size: a key that is
// not there is added to the next slot, and when the map holds more than `limit` entries it is emptied first, as `if (size > limit) clear()`
// does. The data of a slot lives in typed arrays the user owns (slot * its stride). A slot number is good until the next add.
// A small set (hset) stands for the reference's Set of tile keys in the floods, emptied by a generation number.
import { RW, RH } from './realm-k.mjs';
import { SITES_MAX, PK_MAX } from './levels-window-k.mjs';

const SKEW = 8;
const CM_W = RW + 2 * SKEW;
const CM_H = RH + 2 * SKEW;

export function in_realm(X, Y) {
  return X >= 0 && Y >= 0 && X < RW && Y < RH;
}

function cm_index(X, Y) {
  const a = X + SKEW;
  const b = Y + SKEW;
  return a >= 0 && b >= 0 && a < CM_W && b < CM_H ? a * CM_H + b : -1;
}

export function cmap_new(limit) {
  return { limit, n: 0, tab: new Int32Array(CM_W * CM_H).fill(-1), at: new Int32Array(limit + 2) };
}

// The slot of the cell, or -1.
export function cmap_find(m, X, Y) {
  const i = cm_index(X, Y);
  return i < 0 ? -1 : m.tab[i];
}

export function cmap_clear(m) {
  for (let s = 0; s < m.n; s++) if (m.at[s] >= 0) m.tab[m.at[s]] = -1;
  m.n = 0;
}

// The slot for a cell that is not there (the reference's clear at a size, then the set).
export function cmap_add(m, X, Y) {
  if (m.n > m.limit) cmap_clear(m);
  const s = m.n++;
  const i = cm_index(X, Y);
  m.at[s] = i;
  if (i >= 0) m.tab[i] = s;
  return s;
}

// The cell of a slot (its X in out[0], its Y in out[1]).
export function cmap_cell(m, s, out) {
  out[0] = Math.floor(m.at[s] / CM_H) - SKEW;
  out[1] = (m.at[s] % CM_H) - SKEW;
}

// ---- lists of sites and of closed parts, a slot each ----

// A list of way-up sites in world tiles: x, y, whether the realm's own (real) and whether an earth bank.
export function sitelist_new(slots) {
  return { n: new Int32Array(slots), x: new Int32Array(slots * SITES_MAX), y: new Int32Array(slots * SITES_MAX),
    real: new Uint8Array(slots * SITES_MAX), bank: new Uint8Array(slots * SITES_MAX) };
}

export function sitelist_copy(d, ds, s, ss) {
  d.n[ds] = s.n[ss];
  for (let k = 0; k < s.n[ss]; k++) {
    d.x[ds * SITES_MAX + k] = s.x[ss * SITES_MAX + k];
    d.y[ds * SITES_MAX + k] = s.y[ss * SITES_MAX + k];
    d.real[ds * SITES_MAX + k] = s.real[ss * SITES_MAX + k];
    d.bank[ds * SITES_MAX + k] = s.bank[ss * SITES_MAX + k];
  }
}

// A list of the closed walkable parts of a window: size, raised, box in world tiles.
export function pocklist_new(slots) {
  const t = slots * PK_MAX;
  return { n: new Int32Array(slots), size: new Int32Array(t), raised: new Uint8Array(t), x0: new Int32Array(t), y0: new Int32Array(t),
    x1: new Int32Array(t), y1: new Int32Array(t) };
}

export function pocklist_copy(d, ds, s, ss) {
  d.n[ds] = s.n[ss];
  for (let k = 0; k < s.n[ss]; k++) {
    const a = ds * PK_MAX + k;
    const b = ss * PK_MAX + k;
    d.size[a] = s.size[b];
    d.raised[a] = s.raised[b];
    d.x0[a] = s.x0[b];
    d.y0[a] = s.y0[b];
    d.x1[a] = s.x1[b];
    d.y1[a] = s.y1[b];
  }
}

// ---- the set of tile keys ----

export function hset_new(bits) {
  const cap = 1 << bits;
  return { shift: 32 - bits, mask: cap - 1, key: new Int32Array(cap), gen: new Int32Array(cap), now: 1 };
}

export function hset_reset(h) {
  h.now++;
  if (h.now === 2147483647) {
    h.gen.fill(0);
    h.now = 1;
  }
}

function hset_slot(h, k) {
  let i = Math.imul(k, 0x9e3779b1) >>> h.shift;
  while (h.gen[i] === h.now && h.key[i] !== k) i = (i + 1) & h.mask;
  return i;
}

export function hset_has(h, k) {
  const i = hset_slot(h, k);
  return h.gen[i] === h.now;
}

export function hset_add(h, k) {
  const i = hset_slot(h, k);
  h.gen[i] = h.now;
  h.key[i] = k;
}

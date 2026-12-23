// The layout fitted to the shut sides (reference: tools/bake-place.mjs fitsOf; docs/layout-fit.md). The page lays a place against the sides
// shut at play time, which moves set pieces off the band along a shut side that has a way in.
// Only the shut sides that have a way in change the layout, and only four lists of it: feats, findSlots, podSlots and strikes. fits = { by,
// list }: by[set] (the set as four bits, N 1, S 2, W 4, E 8) is 0 where the layout's own lists
// hold, else 1 + the index of the fit in list; each fit is those four lists, whole.
import { SIDE_WORDS } from './layout-k.mjs';
import { land_layout, land_fit_lists } from './layout.mjs';

function same_feat(p, q) {
  return p.id === q.id && p.kind === q.kind && p.x === q.x && p.y === q.y && p.ch === q.ch && p.full === q.full && p.hollow === q.hollow && p.under === q.under;
}

function same_feats(a, b) {
  if (a.length !== b.length) return false;
  for (let k = 0; k < a.length; k++) if (!same_feat(a[k], b[k])) return false;
  return true;
}

function same_finds(a, b) {
  if (a.length !== b.length) return false;
  for (let k = 0; k < a.length; k++) if (a[k].x !== b[k].x || a[k].y !== b[k].y || a[k].kinds[0] !== b[k].kinds[0] || a[k].chance !== b[k].chance) return false;
  return true;
}

function same_pods(a, b) {
  if (a.length !== b.length) return false;
  for (let k = 0; k < a.length; k++) if (a[k].x !== b[k].x || a[k].y !== b[k].y || a[k].on !== b[k].on || a[k].forced !== b[k].forced || a[k].herd !== b[k].herd) return false;
  return true;
}

function same_strikes(a, b) {
  if (a.length !== b.length) return false;
  for (let k = 0; k < a.length; k++) {
    if (a[k].id !== b[k].id || a[k].x !== b[k].x || a[k].y !== b[k].y || a[k].age !== b[k].age || a[k].glass !== b[k].glass) return false;
  }
  return true;
}

// two layouts hold the same four lists
function same_fit(a, b) {
  return same_feats(a.feats, b.feats) && same_finds(a.findSlots, b.findSlots) && same_pods(a.podSlots, b.podSlots) && same_strikes(a.strikes, b.strikes);
}

// the number of a fit already listed (1 + its index in `lays`), or 0
function listed(lays, lay) {
  for (let k = 0; k < lays.length; k++) if (same_fit(lays[k], lay)) return k + 1;
  return 0;
}

function layout_shut(place, ir, rules, o, shut) {
  return land_layout(place, ir, rules, { key: o.key, cell: o.cell, land: o.land, spawns: o.spawns, gate: o.gate, deep: o.deep, seed: o.seed, cliffs: o.cliffs, shut });
}

// the sides with a way in, as bits
function way_bits(ir) {
  let bits = 0;
  for (let k = 0; k < ir.openings.length; k++) bits |= 1 << SIDE_WORDS.indexOf(ir.openings[k].side);
  return bits;
}

// fits for the 15 sets of shut sides; a set is laid as the set masked to the sides that have a way in
export function land_fits(place, ir, rules, o) {
  const open = layout_shut(place, ir, rules, o, 0), ways = way_bits(ir);
  const by = new Array(16).fill(0), lays = [], done = new Int16Array(16).fill(-1);
  for (let set = 1; set < 16; set++) {
    const mask = set & ways;
    if (mask === 0) continue;
    if (done[mask] < 0) {
      const lay = layout_shut(place, ir, rules, o, mask);
      done[mask] = same_fit(lay, open) ? 0 : (listed(lays, lay) || lays.push(lay));
    }
    by[set] = done[mask];
  }
  const list = [];
  for (let k = 0; k < lays.length; k++) list.push(land_fit_lists(lays[k]));
  return { by, list };
}

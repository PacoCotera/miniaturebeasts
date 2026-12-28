// The sites of the landmarks the pin does not have: the Watch Stone on a knoll's top in the Hills (biome downs) and the Great Root deep in
// the Tallwood. A land (an atlas slot of the biome) has one of each at most, found as the Hollow Tree's is (decor-hollow.mjs): a target
// by hash, then rings round it, the first tile whose ground is fit. It is made when first asked and kept in the table `lmk` of the decor
// (state 0 not made, 1 none, 2 a site); a slot of another biome has none. A site is a function of the seed and the land alone.
// A site keeps LMK_MARGIN tiles from its slot's border, more than any keep-off box reaches, so no box crosses into another land.
// A landmark moves no other prop: a tile is a site only where the pin's own decor (no landmark) has no prop in the keep-off boxes
// (decor.mjs decor_base_props), and the picture lies whole inside its place (the cell of CW x CH tiles).
import { num_round, num_cos, num_sin } from './num.mjs';
import { TERR, H, TAG, LMK, LMK_MARGIN, FAM_TREES, FAM_LANDMARK, is_open } from './decor-k.mjs';
import { flags_of, way_zone } from './decor-class.mjs';
import { slot_find, hollow_near } from './decor-hollow.mjs';
import { CW, CH } from './levels-k.mjs';

const RINGS = 300;
const KINDS = LMK.length;
const DEEP_STEP = 2;

// The tables of the sites of a land of `slots` slots: for the slot and the kind k, the place slot * KINDS + k.
export function lmk_make(slots) {
  return { state: new Uint8Array(slots * KINDS), x: new Int32Array(slots * KINDS), y: new Int32Array(slots * KINDS) };
}

function target_x(decor, slot, k) {
  const land = decor.L, hash = H(decor.seed, TAG.LMK + k * 3, land.sax[slot], land.say[slot], 0);
  return Math.floor((land.sx0[slot] + land.sx1[slot]) / 2) + ((hash % 161) - 80);
}

function target_y(decor, slot, k) {
  const land = decor.L, hash = H(decor.seed, TAG.LMK + k * 3 + 1, land.sax[slot], land.say[slot], 0);
  return Math.floor((land.sy0[slot] + land.sy1[slot]) / 2) + ((hash % 221) - 110);
}

// Is the tile fit for the clearing: plain ground (raised ground for a knoll) of no solid class and no trail, off the places'
// rings and the ways up of the land.
function tile_fit(decor, spec, x, y) {
  const land = decor.L, terrain = land.t(land.rec, x, y);
  const ground = spec.knoll ? terrain === TERR.CLIFF && is_open(land.g(land.rec, x, y)) : is_open(terrain) || terrain === TERR.LITTER;
  return ground && flags_of(decor, x, y) === 0 && land.mask(land.rec, x, y) === 0 && !way_zone(decor, x, y);
}

function clearing_fit(decor, spec, x, y) {
  const box = spec.clear;
  for (let dy = -box.up; dy <= box.down; dy++) {
    for (let dx = -box.left; dx <= box.right; dx++) if (!tile_fit(decor, spec, x + dx, y + dy)) return false;
  }
  return true;
}

function wood_ground(terrain) {
  return terrain === TERR.GRASS || terrain === TERR.LITTER || terrain === TERR.DRY || terrain === TERR.TURF || terrain === TERR.THICKET ||
      terrain === TERR.SCRUB;
}

// Does anything but the wood's own ground lie within spec.deep tiles (water, sand, mud, a trail, raised ground)?
function wood_edge_near(decor, spec, x, y) {
  const land = decor.L, reach = spec.deep;
  for (let dy = -reach; dy <= reach; dy += DEEP_STEP) {
    for (let dx = -reach; dx <= reach; dx += DEEP_STEP) if (!wood_ground(land.t(land.rec, x + dx, y + dy))) return true;
  }
  return false;
}

// Does the Hollow Tree's keep-off box touch the landmark's own keep-off box round the tile?
function hollow_touches(decor, spec, x, y) {
  const box = spec.keepTree;
  for (let dy = -box.up; dy <= box.down; dy++) {
    for (let dx = -box.left; dx <= box.right; dx++) if (hollow_near(decor, x + dx, y + dy, true)) return true;
  }
  return false;
}

// The whole picture lies inside the place (the cell): the rows below its top edge and the columns in from its sides it needs.
function inside_place(spec, x, y) {
  const column = ((x % CW) + CW) % CW, row = ((y % CH) + CH) % CH;
  return row >= spec.below && column >= spec.side && column <= CW - 1 - spec.side;
}

// Does the pin's own decor leave the keep-off boxes round the tile empty of props? Then the landmark moves no other prop.
function boxes_empty(decor, spec, x, y) {
  const tree = spec.keepTree, other = spec.keepOther, probe = decor.probe;
  decor.baseIn(decor, x - Math.max(tree.left, other.left), y - Math.max(tree.up, other.up), x + Math.max(tree.right, other.right),
      y + Math.max(tree.down, other.down));
  for (let i = 0; i < probe.n; i++) {
    const box = probe.fam[i] === FAM_TREES || probe.fam[i] === FAM_LANDMARK ? tree : other;
    if (probe.x[i] >= x - box.left && probe.x[i] <= x + box.right && probe.y[i] >= y - box.up && probe.y[i] <= y + box.down) return false;
  }
  return probe.lost === 0;
}

function site_fit(decor, slot, k, x, y) {
  const land = decor.L, spec = LMK[k];
  if (x < land.sx0[slot] + LMK_MARGIN || y < land.sy0[slot] + LMK_MARGIN || x > land.sx1[slot] - LMK_MARGIN ||
      y > land.sy1[slot] - LMK_MARGIN || !inside_place(spec, x, y)) return false;
  return clearing_fit(decor, spec, x, y) && (spec.deep === 0 || !wood_edge_near(decor, spec, x, y)) && !hollow_touches(decor, spec, x, y) &&
      boxes_empty(decor, spec, x, y);
}

// The rings round the target, three tiles a ring: the first fit tile. Writes the tile to `out`; 0 when none.
function site_search(decor, slot, k, out) {
  const land = decor.L, tx = target_x(decor, slot, k), ty = target_y(decor, slot, k);
  const offset = (H(decor.seed, TAG.LMK + k * 3 + 2, land.sax[slot], land.say[slot], 0) % 100) / 100;
  for (let ring = 0; ring <= RINGS; ring += 3) {
    const around = 8 * Math.max(ring / 3, 1);
    for (let i = 0; i < around; i++) {
      const angle = (2 * Math.PI * i) / around + offset;
      const x = num_round(tx + ring * num_cos(angle)), y = num_round(ty + ring * num_sin(angle));
      if (!site_fit(decor, slot, k, x, y)) continue;
      out.x = x;
      out.y = y;
      return 1;
    }
  }
  return 0;
}

function site_make(decor, slot, k) {
  const table = decor.lmk, at = slot * KINDS + k, found = { x: 0, y: 0 };
  if (decor.L.sbiome[slot] === decor.R.lmkBiome[k] && site_search(decor, slot, k, found)) {
    table.state[at] = 2;
    table.x[at] = found.x;
    table.y[at] = found.y;
  } else {
    table.state[at] = 1;
  }
}

// The state of the kind's site in the slot, made if not yet: 2 when there is one. A decor made without landmarks has none.
function site_state(decor, slot, k) {
  if (decor.lmkOff === true) return 1;
  if (decor.lmk.state[slot * KINDS + k] === 0) site_make(decor, slot, k);
  return decor.lmk.state[slot * KINDS + k];
}

// The sites of the slots a world box [x0, x1] x [y0, y1] touches (made if not yet), by slot and kind: into decor.lmkSites
// { count, kind, x, y }.
export function lmk_sites_in(decor, x0, y0, x1, y1) {
  const land = decor.L, out = decor.lmkSites;
  out.count = 0;
  for (let slot = 0; slot < land.nslots; slot++) {
    if (land.sx1[slot] < x0 || land.sx0[slot] > x1 || land.sy1[slot] < y0 || land.sy0[slot] > y1) continue;
    for (let k = 0; k < KINDS; k++) {
      if (site_state(decor, slot, k) !== 2) continue;
      out.kind[out.count] = LMK[k].kind;
      out.x[out.count] = decor.lmk.x[slot * KINDS + k];
      out.y[out.count] = decor.lmk.y[slot * KINDS + k];
      out.count++;
    }
  }
}

// The site of the kind (its index in LMK) in the atlas place (ax, ay), made if not yet: 1 and out { x, y }, or 0.
export function lmk_site_of(decor, k, ax, ay, out) {
  const slot = slot_find(decor.L, ax, ay);
  if (slot < 0 || site_state(decor, slot, k) !== 2) return 0;
  out.x = decor.lmk.x[slot * KINDS + k];
  out.y = decor.lmk.y[slot * KINDS + k];
  return 1;
}

// The first slot whose box holds the tile, or -1.
function slot_of_tile(land, x, y) {
  for (let slot = 0; slot < land.nslots; slot++) {
    if (x >= land.sx0[slot] && x <= land.sx1[slot] && y >= land.sy0[slot] && y <= land.sy1[slot]) return slot;
  }
  return -1;
}

// The tiles other props keep off: the landmarks' keep-off boxes (a tree keeps further off than the rest). A box never leaves its slot.
function lmk_near(decor, x, y, tree) {
  const slot = slot_of_tile(decor.L, x, y);
  if (slot < 0) return false;
  for (let k = 0; k < KINDS; k++) {
    if (decor.L.sbiome[slot] !== decor.R.lmkBiome[k] || site_state(decor, slot, k) !== 2) continue;
    const box = tree ? LMK[k].keepTree : LMK[k].keepOther, sx = decor.lmk.x[slot * KINDS + k], sy = decor.lmk.y[slot * KINDS + k];
    if (x >= sx - box.left && x <= sx + box.right && y >= sy - box.up && y <= sy + box.down) return true;
  }
  return false;
}

// Is the tile in a keep-off box of the Hollow Tree or of a landmark? tree: the box of a tree.
export function keep_near(decor, x, y, tree) {
  return hollow_near(decor, x, y, tree) || lmk_near(decor, x, y, tree);
}

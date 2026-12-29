// The sites of the landmarks the pin does not have: the Watch Stone on a knoll's top in the Hills (biome downs) and the Great Root deep in
// the Tallwood. A land (an atlas slot of the biome) has one of each at most, found as the Hollow Tree's is (decor-hollow.mjs): a target
// by hash, then rings round it, the first tile whose ground is fit. It is made when first asked and kept in the table `lmk` of the decor
// (state 0 not made, 1 none, 2 a site); a slot of another biome has none. A site is a function of the seed and the land alone.
// A site keeps LMK_MARGIN tiles from its slot's border, more than any keep-off box reaches, so no box crosses into another land.
// A landmark moves no other prop: a tile is a site only where the pin's own decor (no landmark) has no prop in its box but trees
// that it clears (decor.mjs decor_base_props), and the picture lies whole inside its place (the cell of CW x CH tiles).
import { TERR, H, TAG, LMK, LMK_MARGIN, FAM_TREES, FAM_LANDMARK, is_open } from './decor-k.mjs';
import { flags_of, way_zone } from './decor-class.mjs';
import { hollow_near, ring_tile, in_margin } from './decor-hollow.mjs';
import { CW, CH } from './levels-k.mjs';
import { land_landmark_at } from './landmarks.mjs';
import { L_WATER } from './realm-level-k.mjs';
import { MW, MH, ATLAS } from './realm-k.mjs';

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
  if (spec.deep !== 0 && wood_edge_near(decor, spec, x, y)) return false;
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

// Does the Hollow Tree's keep-off box touch the landmark's own box round the tile?
function hollow_touches(decor, spec, x, y) {
  const box = spec.keep;
  for (let dy = -box.up; dy <= box.down; dy++) {
    for (let dx = -box.left; dx <= box.right; dx++) if (hollow_near(decor, x + dx, y + dy, true)) return true;
  }
  return false;
}

// The whole picture lies inside ONE place (the cell): its foot is `above` rows from the place's top edge, `below` from its bottom
// edge and `side` columns from the sides.
function inside_place(spec, x, y) {
  const column = ((x % CW) + CW) % CW, row = ((y % CH) + CH) % CH;
  return row >= spec.above && row <= CH - 1 - spec.below && column >= spec.side && column <= CW - 1 - spec.side;
}

// Does the pin's own decor (no landmark) leave the landmark's box round the tile free of props, trees apart where the landmark clears
// them? Then the landmark moves no other prop.
function box_free(decor, spec, x, y) {
  const box = spec.keep, probe = decor.probe;
  decor.baseIn(decor, x - box.left, y - box.up, x + box.right, y + box.down);
  for (let i = 0; i < probe.n; i++) if (!(spec.clears && probe.fam[i] === FAM_TREES)) return false;
  return probe.lost === 0;
}

// Does the cell of the tile hold nothing a drawn landmark could be named and marked for? A cell holds one landmark and the hold makes only
// land cells: a cell that has one of the realm's own landmarks, or is water or an island (hold.mjs cell_load), is no site.
function cell_unfit(decor, x, y) {
  const realm = decor.L.C;
  if (!realm) return false;        // a land record with no realm behind it (the decor's own tests): no cell is taken
  const cell_x = Math.floor(x / CW), cell_y = Math.floor(y / CH);
  const region = realm.W.regions[Math.floor(cell_y / MH) * ATLAS + Math.floor(cell_x / MW)];
  if (!region) return true;
  const at = (cell_y % MH) * MW + (cell_x % MW);
  if (region.land[at] === L_WATER || region.island[at] !== 0) return true;
  return land_landmark_at(realm, realm.pl.LM, decor, cell_x, cell_y) >= 0;
}

function site_fit(decor, slot, spec, x, y) {
  return in_margin(decor.L, slot, x, y, LMK_MARGIN) && inside_place(spec, x, y) && !cell_unfit(decor, x, y) &&
      clearing_fit(decor, spec, x, y) && !hollow_touches(decor, spec, x, y) && box_free(decor, spec, x, y);
}

// The rings round the target: the first fit tile. Writes the tile to `out`; 0 when none. Rings three tiles apart, eight tiles round for
// each step of three, are tried first: where they find none, every tile of every ring (the next best tile) is.
function site_search(decor, slot, k, out) {
  const land = decor.L, spec = LMK[k], tx = target_x(decor, slot, k), ty = target_y(decor, slot, k);
  const found = { x: 0, y: 0 };
  const offset = (H(decor.seed, TAG.LMK + k * 3 + 2, land.sax[slot], land.say[slot], 0) % 100) / 100;
  for (let pass = 0; pass < 2; pass++) {
    const step = pass === 0 ? 3 : 1;
    for (let ring = 0; ring <= RINGS; ring += step) {
      const around = pass === 0 ? 8 * Math.max(ring / 3, 1) : Math.max(8, Math.ceil(2 * Math.PI * ring));
      for (let i = 0; i < around; i++) {
        ring_tile(tx, ty, ring, (2 * Math.PI * i) / around + offset, found);
        if (!site_fit(decor, slot, spec, found.x, found.y)) continue;
        out.x = found.x;
        out.y = found.y;
        return 1;
      }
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
  out.left = x0;
  out.top = y0;
  out.right = x1;
  out.bottom = y1;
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

// The first slot whose box holds the tile, or -1.
function slot_of_tile(land, x, y) {
  for (let slot = 0; slot < land.nslots; slot++) {
    if (x >= land.sx0[slot] && x <= land.sx1[slot] && y >= land.sy0[slot] && y <= land.sy1[slot]) return slot;
  }
  return -1;
}

// Does a landmark that clears trees take the tree whose foot is the tile? The tree is left out of the props, never moved: the Great Root's
// box has none of the pin's trees.
export function lmk_clears(decor, x, y) {
  const slot = slot_of_tile(decor.L, x, y);
  if (slot < 0) return false;
  for (let k = 0; k < KINDS; k++) {
    if (!LMK[k].clears || decor.L.sbiome[slot] !== decor.R.lmkBiome[k] || site_state(decor, slot, k) !== 2) continue;
    const box = LMK[k].keep, sx = decor.lmk.x[slot * KINDS + k], sy = decor.lmk.y[slot * KINDS + k];
    if (x >= sx - box.left && x <= sx + box.right && y >= sy - box.up && y <= sy + box.down) return true;
  }
  return false;
}

// The reader that fills state/level.mjs's record from one baked place, once when it is loaded: the fits (the set pieces and lists of each
// set of shut sides, fit 0 in force) and the tiles no Call could ever reach.
import { FEAT_MAX, FEAT_BUSH, CALL_R, CALL_D2 } from '../data/walk.mjs';
import { level_new, level_fit_put } from '../state/level.mjs';
import {
  FEAT_SLAB, UNDER_NONE, UNDER_POD, UNDER_MAT, UNDER_FIND, GROUND_MEADOW, GROUND_POND, GROUND_ROCK, GROUND_WOOD, GROUND_CAVE
} from '../data/hold.mjs';
import { FEAT_STONE, FEAT_CUP, FEAT_MARK, FEAT_CAVE } from '../data/pieces.mjs';

// The kind of a baked piece's letter: b a bush, s a slab, k a stone, u a dew cup, g, d and n the cave's. 0 for a letter nobody knows.
const KIND_OF = { b: FEAT_BUSH, s: FEAT_SLAB, k: FEAT_STONE, u: FEAT_CUP, g: FEAT_CAVE, d: FEAT_CAVE, n: FEAT_CAVE };
const UNDER_OF = { pod: UNDER_POD, mat: UNDER_MAT, find: UNDER_FIND };

// The number of an id: b3 is 3; the cave's `g` and `d` have none and are 0.
function id_number(id) {
  return Number(id.slice(1)) || 0;
}

function feat_put(e, n, kind, f) {
  e.feat_kind[n] = kind;
  e.feat_id[n] = id_number(f.id);
  e.feat_x[n] = f.x;
  e.feat_y[n] = f.y;
  if (kind === FEAT_SLAB) e.feat_under[n] = UNDER_OF[f.under] || UNDER_NONE;
  else if (kind === FEAT_STONE) e.feat_ch[n] = f.ch || 0;
  else if (kind === FEAT_CUP) cup_put(e, n, f);
  else if (kind === FEAT_MARK) mark_put(e, n, f);
}

// What a cup was made as: full, and hollow (a baked cup may have no `hollow`).
function cup_put(e, n, f) {
  e.feat_full[n] = Number(Boolean(f.full));
  e.feat_hollow[n] = Number(Boolean(f.hollow));
}

// What a baked strike mark was made as: its age in world turns, and whether it is glass.
function mark_put(e, n, f) {
  e.feat_glass[n] = Number(Boolean(f.glass));
  e.feat_age[n] = f.age;
}

// The pieces of a fit in the order the lists keep: the bushes and slabs, then the stones, cups and the cave's, each in the baked order,
// then the strike marks. The bushes and slabs take the places they always took in the lists (a save writes a slab by its place), so a piece
// that came later takes none of theirs.
function feats_make(feats, strikes, e) {
  let n = 0;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < feats.length && n < FEAT_MAX; i++) {
      const kind = KIND_OF[feats[i].kind] || 0;
      if (kind === 0 || (kind === FEAT_BUSH || kind === FEAT_SLAB) !== (pass === 0)) continue;
      feat_put(e, n, kind, feats[i]);
      n += 1;
    }
  }
  for (let i = 0; i < strikes.length && n < FEAT_MAX; i++) {
    feat_put(e, n, FEAT_MARK, strikes[i]);
    n += 1;
  }
  e.feat_n = n;
}

// One fit: the set pieces and the other two lists as the baker wrote them (the grid's own, or one of grid.fits.list).
function fit_make(e, feats, find_slots, pod_slots, strikes) {
  feats_make(feats, strikes, e);
  // read once here: render/ground.mjs asks the number at every draw
  for (let i = 0; i < find_slots.length; i++) find_slots[i].pearl = find_slots[i].kinds[0] === 'pearl' ? 1 : 0;
  e.find_slots = find_slots;
  e.pod_slots = pod_slots;
}

// The grid's own lists are fit 0; grid.fits.list[n - 1] is fit n and grid.fits.by says which set of shut sides takes which. A place with no
// `fits` is one fit, its own.
function fits_make(grid, lv) {
  const has = grid.fits !== undefined && grid.fits !== null;   // a grid a test makes by hand has none either
  fit_make(lv.fit[0], grid.feats || [], grid.find_slots || [], grid.pod_slots || [], grid.strikes || []);
  const list = has ? grid.fits.list : [];
  for (let n = 0; n < list.length; n++) fit_make(lv.fit[n + 1], list[n].feats, list[n].findSlots, list[n].podSlots, list[n].strikes);
  lv.fit_n = 1 + list.length;
  if (has) lv.fit_by.set(grid.fits.by);
  level_fit_put(lv, null, 0, 1);   // the grid's own lists in force: the one writer fills the level's lists from fit 0
}

// The ground a place is, for the shell of a pod that lies in it (the reference's POD_SHELL): the place's word as the baked file gives it.
const GROUND_OF = { meadow: GROUND_MEADOW, pond: GROUND_POND, rock: GROUND_ROCK, wood: GROUND_WOOD, cave: GROUND_CAVE };

// The reference's veilable(): a tile is under the veil only when a Call from some walkable tile reaches it, and never on steep ground.
function veilable_make(grid, lv) {
  const reach = CALL_R;
  for (let i = 0; i < grid.w * grid.h; i++) {
    if (!grid.reach[i]) continue;
    lv.walk_n += 1;
    const x0 = i % grid.w;
    const y0 = (i / grid.w) | 0;
    for (let y = Math.max(0, y0 - reach); y <= Math.min(grid.h - 1, y0 + reach); y++) {
      for (let x = Math.max(0, x0 - reach); x <= Math.min(grid.w - 1, x0 + reach); x++) {
        if ((x - x0) * (x - x0) + (y - y0) * (y - y0) <= CALL_D2) lv.veilable[y * grid.w + x] = 1;
      }
    }
  }
  for (let i = 0; i < grid.w * grid.h; i++) if (grid.steep[i]) lv.veilable[i] = 0;
}

// grid: place.grid from baked_place_load; blocked: from baked_walk_load. Returns the level record; its ground gives the shell of a pod
// lying in the place, the word for the place is data/hold-words.mjs's WORD_LAND_OF_GROUND by that ground.
export function level_make(grid, blocked) {
  const lv = level_new(grid, blocked, GROUND_OF[grid.name] === undefined ? GROUND_MEADOW : GROUND_OF[grid.name]);
  // a grid made without raised land (a test's, or a place baked before raised land) has none
  if (!grid.raised) grid.raised = new Uint8Array(grid.w * grid.h);
  if (!grid.shelter) grid.shelter = new Uint8Array(grid.w * grid.h);   // a grid made by hand has no overhangs
  if (!grid.clear) grid.clear = new Uint8Array(grid.w * grid.h).fill(1);   // ... and no crowns
  if (!grid.decal_on) grid.decal_on = new Uint8Array(grid.w * grid.h);   // ... and no decals
  fits_make(grid, lv);
  veilable_make(grid, lv);
  return lv;
}

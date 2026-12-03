// A window's ground, from the fields by the biome's recipe (reference gen7/place.mjs lines 598-620, the stage marks 'fields', 'ground' and
// 'pools+bays'): sand-coloured scree, then the wood floor's litter, dry grass and turf, scrub, thicket, water; then the pools dropped and
// the bays smoothed (no bay, strip or block under 3 tiles wide, so shores and thickets do not read as walls).
//   land_win_fields(C, win, X, Y)   the five fields of the window's 63 cells into the record (the cell X, Y is the window's centre)
//   land_win_ground(C, win)         the recipe's ground at every tile, and the shore width of each
//   land_win_bays(win)              the pools dropped, the bays of water and of thicket smoothed
// The window's corner (win.gx0, win.gy0) is set (land_win_origin).
import { ATLAS, MW, MH } from './realm-k.mjs';
import { simplex_at } from './simplex.mjs';
import { land_chunk } from './ctx-fields.mjs';
import {
  land_recipe_at, SAND_AT, GR_ROCK_ADD, GR_SCRUB_AT, GR_SCRUB_NOISE, GR_THICKET_AT, GR_WATER_AT, GR_LITTER_AT,
  GR_SHORE, GR_CHAN, GR_MASK, GR_DRY, GR_TURF,
} from './ground.mjs';
import { land_lowered_at } from './levels-cell.mjs';
import { land_drop_pools, land_smooth_bays } from './passes-2.mjs';
import { TV_WATER, TV_THICKET, TV_SCRUB, TV_LITTER, TV_DRY, TV_TURF, TV_SCREE } from './terrain-k.mjs';
import { CW, CH } from './levels-k.mjs';
import { WIN_X, WIN_Y, HX, HY } from './gates-k.mjs';
import { LITTER_NONE, LITTER_FLOOR, CHAN_MIN } from './window-k.mjs';

// One row of a cell's fields (CW values from the chunk's base) into the window row at o.
function fields_row(C, win, k, o) {
  for (let tx = 0; tx < CW; tx++) {
    win.forest[o + tx] = C.ck_forest[k + tx];
    win.rock[o + tx] = C.ck_rock[k + tx];
    win.wet[o + tx] = C.ck_wet[k + tx];
    win.scrub[o + tx] = C.ck_scrub[k + tx];
    win.push[o + tx] = C.ck_push[k + tx];
  }
}

export function land_win_fields(C, win, X, Y) {
  for (let j = 0; j < WIN_Y; j++) {
    for (let i = 0; i < WIN_X; i++) {
      const base = land_chunk(C, X - HX + i, Y - HY + j);
      for (let ty = 0; ty < CH; ty++) fields_row(C, win, base + ty * CW, (j * CH + ty) * win.W + i * CW);
    }
  }
}

// Scree, litter, dry grass or turf, in that order of right: the first that holds is the tile's ground; a tile none holds for stays as it
// is.
function ground_base(C, win, i, gx, gy) {
  const r = win.rec;
  if (win.rock[i] + r[GR_ROCK_ADD] > SAND_AT && !land_lowered_at(C.V, gx, gy)) {
    win.t[i] = TV_SCREE;
    return;
  }
  if (r[GR_LITTER_AT] < LITTER_NONE && win.forest[i] + LITTER_FLOOR * simplex_at(C.nE, gx, gy) + win.push[i] > r[GR_LITTER_AT]) {
    win.t[i] = TV_LITTER;
    return;
  }
  if (r[GR_DRY] > 0 || r[GR_TURF] > 0) {
    const u = 0.5 + 0.5 * simplex_at(C.nD, gx, gy);
    if (u < r[GR_DRY]) win.t[i] = TV_DRY;
    else if (1 - u < r[GR_TURF]) win.t[i] = TV_TURF;
  }
}

// Scrub (never on dry grass or turf: a scrub patch is darker than they are and would read as a hole on them), then thicket.
function ground_wood(win, i) {
  const r = win.rec;
  const f = win.forest[i];
  const v = win.t[i];
  if (f > r[GR_SCRUB_AT] && f <= r[GR_THICKET_AT] && win.scrub[i] > r[GR_SCRUB_NOISE] && v !== TV_DRY && v !== TV_TURF) win.t[i] = TV_SCRUB;
  if (f > r[GR_THICKET_AT]) win.t[i] = TV_THICKET;
}

// Water: where the ground is wet, or in the recipe's channel, a band of the channel noise where the gap noise is high.
function ground_water(C, win, i, gx, gy) {
  const r = win.rec;
  if (win.wet[i] > r[GR_WATER_AT]) win.t[i] = TV_WATER;
  else if (r[GR_CHAN] > CHAN_MIN && Math.abs(simplex_at(C.nC, gx, gy)) < r[GR_CHAN]) {
    if (simplex_at(C.nM, gx, gy) > r[GR_MASK]) win.t[i] = TV_WATER;
  }
}

export function land_win_ground(C, win) {
  const slots = C.W.realm.slot_biome;
  for (let i = 0; i < win.W * win.H; i++) {
    const gx = win.gx0 + (i % win.W);
    const gy = win.gy0 + ((i / win.W) | 0);
    land_recipe_at(slots, ATLAS, MW * CW, MH * CH, gx, gy, win.rec);
    ground_base(C, win, i, gx, gy);
    ground_wood(win, i);
    ground_water(C, win, i, gx, gy);
    win.shore[i] = win.rec[GR_SHORE];
  }
}

export function land_win_bays(win) {
  land_drop_pools(win.t, win.W, win.H, win.K.w);
  land_smooth_bays(win.t, win.W, win.H, TV_WATER, win.K.w);
  land_smooth_bays(win.t, win.W, win.H, TV_THICKET, win.K.w);
}

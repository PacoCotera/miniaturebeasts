// The Rupar's four places (data/round.mjs PLACE_OF_PART_RUPAR), drawn as the Tuikis's are from the realm's seed, her id and the place's own
// bushes, sites and faces, so nothing is saved: a fruit bush, a sunning spot of open ground, her den at the foot of a whole face, and the
// foot of her bank. Each is written into `out` as a one-site list (out.x[0], out.y[0]). Where the place lacks one, the next stands in
// (PLACE_FRUIT and PLACE_BANK by the sunning spot, that by the den, that by a quiet site of the place).
// sites_bank is the one bank site test: the dug way's builds call it too. Reads the level and the creature world; writes only `out`.
import { SITE_SHORE, SITE_SWEEP, SITE_LAND } from '../data/creatures.mjs';
import { FEAT_BUSH } from '../data/walk.mjs';
import {
  PLACE_FRUIT, PLACE_SUN, PLACE_DEN, PLACE_BANK, FACE_ROWS, BANK_RUN_MIN, BANK_SITES_MAX,
} from '../data/round.mjs';
import { grid_holds } from '../state/grid.mjs';
import { level_walks } from '../state/level.mjs';
import { dice_draw_isii, dice_pick_index } from './dice.mjs';
import { sites_quiet } from './sites.mjs';

const NO_PLACE = -1;
const FALL_BACK = [PLACE_SUN, PLACE_DEN, NO_PLACE, PLACE_SUN];   // what stands in for PLACE_FRUIT .. PLACE_BANK

// Can a creature stand on tile (x, y): ground that walks, reached from the ways in, no set piece on it.
function stands(lv, x, y) {
  if (!grid_holds(lv.grid, x, y) || level_walks(lv, y * lv.grid.width + x) === 0 || lv.grid.reach[y * lv.grid.width + x] === 0) return 0;
  for (let slot = 0; slot < lv.feat_n; slot++) if (lv.feat_x[slot] === x && lv.feat_y[slot] === y) return 0;
  return 1;
}

// Is tile (x, y) the first rock row of a whole face: FACE_ROWS rows of rock under a raised lip, with ground below, all inside the place.
function face_top(lv, x, y) {
  const grid = lv.grid;
  const width = grid.width;
  if (y < 1 || y + FACE_ROWS >= grid.height || grid.raised[(y - 1) * width + x] !== 1 || grid.steep[(y - 1) * width + x] !== 0) return 0;
  for (let row = 0; row < FACE_ROWS; row++) if (grid.steep[(y + row) * width + x] === 0) return 0;
  return grid.steep[(y + FACE_ROWS) * width + x] === 0 ? 1 : 0;
}

// Are the two top tiles of a cut at column x (the lip row and the row above it) and the two tiles at its foot standable, the top raised.
function bank_ready(lv, x, lip) {
  const width = lv.grid.width;
  for (let dx = 0; dx < 2; dx++) {
    if (stands(lv, x + dx, lip + FACE_ROWS + 1) === 0) return 0;
    for (let row = lip - 1; row <= lip; row++) {
      if (row < 0 || stands(lv, x + dx, row) === 0 || lv.grid.raised[row * width + x + dx] !== 1) return 0;
    }
  }
  return 1;
}

// The bank sites of the place: in each straight run of BANK_RUN_MIN or more whole faces on one lip row, the first window of that many
// columns whose middle two can be stood on at the foot and on the top (reached today). At most BANK_SITES_MAX, by lip row then column.
// `out` { count, x, lip }: x the left of the two middle columns, lip the lip row; the foot row is lip + FACE_ROWS + 1.
export function sites_bank(lv, out) {
  out.count = 0;
  for (let top = 1; top < lv.grid.height && out.count < BANK_SITES_MAX; top++) {
    let run = 0;
    for (let x = 0; x <= lv.grid.width; x++) {
      if (x < lv.grid.width && face_top(lv, x, top) === 1) { run += 1; continue; }
      for (let left = x - run; left + BANK_RUN_MIN <= x && out.count < BANK_SITES_MAX; left++) {
        if (bank_ready(lv, left + 2, top - 1) === 0) continue;
        out.x[out.count] = left + 2;
        out.lip[out.count] = top - 1;
        out.count += 1;
        break;
      }
      run = 0;
    }
  }
  return out.count;
}

const BANKS = { count: 0, x: new Uint8Array(BANK_SITES_MAX), lip: new Uint8Array(BANK_SITES_MAX) };

function draw_pick(level, id, which, count) {
  return dice_pick_index(dice_draw_isii(level.cw.seed, 'places', id, which), count);
}

// Her fruit bush: one of the level's by her draw.
function place_fruit(level, id, out) {
  let count = 0;
  for (let slot = 0; slot < level.feat_n; slot++) count += level.feat_kind[slot] === FEAT_BUSH ? 1 : 0;
  if (count === 0) return 0;
  let pick = draw_pick(level, id, PLACE_FRUIT, count);
  for (let slot = 0; slot < level.feat_n; slot++) {
    if (level.feat_kind[slot] !== FEAT_BUSH || pick-- !== 0) continue;
    out.x[0] = level.feat_x[slot];
    out.y[0] = level.feat_y[slot];
    return 1;
  }
  return 0;
}

// Is site `site` of the place open ground for a sunning spot: a plain, tall-grass or shore site no crown hangs over and no overhang
// shelters.
function sun_site(level, site) {
  const sites = level.cw.sites;
  const kind = sites.kind[site];
  if (kind !== SITE_LAND && kind !== SITE_SWEEP && kind !== SITE_SHORE) return 0;
  const at = sites.y[site] * level.grid.width + sites.x[site];
  return level.grid.clear[at] === 1 && level.grid.shelter[at] === 0 ? 1 : 0;
}

function place_sun(level, id, out) {
  const sites = level.cw.sites;
  let count = 0;
  for (let site = 0; site < sites.count; site++) count += sun_site(level, site);
  if (count === 0) return 0;
  let pick = draw_pick(level, id, PLACE_SUN, count);
  for (let site = 0; site < sites.count; site++) {
    if (sun_site(level, site) === 0 || pick-- !== 0) continue;
    out.x[0] = sites.x[site];
    out.y[0] = sites.y[site];
    return 1;
  }
  return 0;
}

// Her den: the foot of a whole face (the row under its last rock row) where she can stand, by her draw.
function place_den(level, id, out) {
  let count = 0;
  for (let y = 1; y < level.grid.height; y++) {
    for (let x = 0; x < level.grid.width; x++) count += face_top(level, x, y) === 1 && stands(level, x, y + FACE_ROWS) === 1 ? 1 : 0;
  }
  if (count === 0) return 0;
  let pick = draw_pick(level, id, PLACE_DEN, count);
  for (let y = 1; y < level.grid.height; y++) {
    for (let x = 0; x < level.grid.width; x++) {
      if (face_top(level, x, y) === 0 || stands(level, x, y + FACE_ROWS) === 0 || pick-- !== 0) continue;
      out.x[0] = x;
      out.y[0] = y + FACE_ROWS;
      return 1;
    }
  }
  return 0;
}

// Her bank: the foot of one of the place's bank sites, by her draw (the left of the cut's two middle columns).
function place_bank(level, id, out) {
  if (sites_bank(level, BANKS) === 0) return 0;
  const site = draw_pick(level, id, PLACE_BANK, BANKS.count);
  out.x[0] = BANKS.x[site];
  out.y[0] = BANKS.lip[site] + FACE_ROWS + 1;
  return 1;
}

function place_own(level, id, which, out) {
  if (which === PLACE_FRUIT) return place_fruit(level, id, out);
  if (which === PLACE_SUN) return place_sun(level, id, out);
  return which === PLACE_DEN ? place_den(level, id, out) : place_bank(level, id, out);
}

// The place Rupar `id` keeps for `which` (PLACE_FRUIT .. PLACE_BANK) into `out`: her own, else the one that stands in for it, at last a
// quiet site; 0 when the place has no site at all, so no day.
export function sites_rupar_place(level, id, which, out) {
  for (let at = which; at !== NO_PLACE; at = FALL_BACK[at - PLACE_FRUIT]) if (place_own(level, id, at, out) === 1) return 1;
  return sites_quiet(level, id, PLACE_DEN, out);
}

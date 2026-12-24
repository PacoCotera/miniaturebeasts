// A site list: plain arrays, `id` the site's number before the walk filter (the reference's i; a draw's ties break on it).
// rules/sites.mjs fills it; store/creatures.mjs holds one for each place.
import { SITE_MAX, FAM_SWEEPS, FAM_REEDS, FAM_TREES } from '../data/creatures.mjs';
import { TILE, APRON, T_TALL, T_REEDS } from '../data/walk.mjs';
import { WICKLE_CLUMP_SPRITES } from '../data/round.mjs';
import { grid_holds } from './grid.mjs';

export function sites_new() {
  return {
    count: 0, kind: new Uint8Array(SITE_MAX), x: new Uint8Array(SITE_MAX), y: new Uint8Array(SITE_MAX), hollow: new Uint8Array(SITE_MAX),
    id: new Uint8Array(SITE_MAX)
  };
}

// ---------- tall grass ----------
// A tile of the place is tall grass when it is ground of the tall-grass kind, a low tuft (a FAM_SWEEPS prop) or a clump of
// the tall kind (a decal, 19 px, data/round.mjs WICKLE_CLUMP_SPRITES). The Wickle's grass and her flight to it (rules/sites-wickle.mjs,
// rules/dive.mjs) and how low she is drawn in it (render/wild-motion.mjs) read it. Reads the level; writes nothing.
// The tile (y * width + x) of decal `decal` of the place by its foot, as the plants are read, or -1 when it lies off the place.
export function decal_tile(grid, decal) {
  const x = Math.floor(grid.decal_x[decal] / TILE) - APRON;
  const y = Math.floor(grid.decal_y[decal] / TILE) - APRON;
  return x >= 0 && y >= 0 && x < grid.width && y < grid.height ? y * grid.width + x : -1;
}

// Is decal `decal` one of the tall clumps.
export const decal_is_clump = (grid, decal) => (WICKLE_CLUMP_SPRITES.includes(grid.decal_kind[decal]) ? 1 : 0);

// Is there a tall-grass tuft (a prop) or a tall clump (a decal) on tile (x, y) of the place.
function tuft_or_clump_at(level, x, y) {
  const cw = level.cw, grid = level.grid, tile = y * grid.width + x;
  for (let prop = 0; cw && prop < cw.prop_n; prop++) {
    if (cw.prop_x[prop] === x && cw.prop_y[prop] === y && cw.prop_fam[prop] === FAM_SWEEPS) return 1;
  }
  for (let decal = 0; decal < grid.decal_n; decal++) {
    if (decal_is_clump(grid, decal) === 1 && decal_tile(grid, decal) === tile) return 1;
  }
  return 0;
}

// Is tile (x, y) of the place tall grass: 1, else 0 (also for a tile outside the place).
export function tall_grass_at(level, x, y) {
  if (!grid_holds(level.grid, x, y)) return 0;
  return level.grid.tiles[y * level.grid.width + x] === T_TALL || tuft_or_clump_at(level, x, y) === 1 ? 1 : 0;
}

// Is tile (x, y) of the place cover: tall grass or reeds as ground, or a prop of low grass or reeds on it. 0 off the place.
// rules/ease.mjs asks it for the ground a step lands on and for "is he hidden", and the partner's drawing asks it too.
export function cover_at(level, x, y) {
  if (!grid_holds(level.grid, x, y)) return 0;
  const tile = level.grid.tiles[y * level.grid.width + x];
  if (tile === T_TALL || tile === T_REEDS) return 1;
  const cw = level.cw;
  for (let prop = 0; cw && prop < cw.prop_n; prop++) {
    if (cw.prop_x[prop] === x && cw.prop_y[prop] === y && (cw.prop_fam[prop] === FAM_SWEEPS || cw.prop_fam[prop] === FAM_REEDS)) return 1;
  }
  return 0;
}

// Is tile (x, y) of the place long growth drawn over a creature's feet: tall grass or reeds as ground, a reed prop, or a tall clump (a
// decal). A low tuft never is, nor any other low prop. The narrower question beside cover_at (which the carry table keeps): the Wickle at
// his heel hides him only on these tiles. 0 off the place.
export function hiding_at(level, x, y) {
  if (!grid_holds(level.grid, x, y)) return 0;
  const grid = level.grid, tile = y * grid.width + x;
  if (grid.tiles[tile] === T_TALL || grid.tiles[tile] === T_REEDS) return 1;
  const cw = level.cw;
  for (let prop = 0; cw && prop < cw.prop_n; prop++) {
    if (cw.prop_x[prop] === x && cw.prop_y[prop] === y && cw.prop_fam[prop] === FAM_REEDS) return 1;
  }
  for (let decal = 0; decal < grid.decal_n; decal++) {
    if (decal_is_clump(grid, decal) === 1 && decal_tile(grid, decal) === tile) return 1;
  }
  return 0;
}

// Calls take(x, y) for each tuft or reed prop of the place, then each tile of long grass (the Wickle's grass of the second look).
export function grass_each(level, take) {
  const grid = level.grid, cw = level.cw;
  for (let prop = 0; prop < cw.prop_n; prop++) {
    if (cw.prop_fam[prop] === FAM_SWEEPS || cw.prop_fam[prop] === FAM_REEDS) take(cw.prop_x[prop], cw.prop_y[prop]);
  }
  for (let at = 0; at < grid.width * grid.height; at++) if (grid.tiles[at] === T_TALL) take(at % grid.width, (at / grid.width) | 0);
}

// Calls take(x, y) for each tree prop that stands on the place's grid (its outer ring too): the Tuliko's trunk (rules/sites-rupar.mjs).
export function trees_each(level, take) {
  const cw = level.cw, { width, height } = level.grid;
  for (let prop = 0; prop < cw.prop_n; prop++) {
    const x = cw.prop_x[prop], y = cw.prop_y[prop];
    if (cw.prop_fam[prop] === FAM_TREES && x >= 0 && y >= 0 && x < width && y < height) take(x, y);
  }
}

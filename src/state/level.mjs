// What the rules read of one baked place: the walk grid and the blocking table, the bush list with its tile map,
// the tiles no Call could ever reach (they are never under the veil), and how many tiles can be walked.
// Plain records and typed arrays; the rules never change it. store/level.mjs fills it from a baked place; the rules and the checks only read.
import { PLACE_MAX_W, PLACE_MAX_H, FEAT_MAX } from '../data/walk.mjs';

// An empty level record for a grid. `ground` gives the shell of a pod lying in the place, `land_word` the place's name the lines say.
export function level_new(grid, blocked, ground, land_word) {
  return {
    grid: grid, blocked: blocked, ground: ground, land_word: land_word,
    feat_n: 0, feat_kind: new Uint8Array(FEAT_MAX), feat_id: new Uint8Array(FEAT_MAX), feat_x: new Uint8Array(FEAT_MAX), feat_y: new Uint8Array(FEAT_MAX),
    feat_under: new Uint8Array(FEAT_MAX),   // what lies under a slab (UNDER_*)
    feat_at: new Uint8Array(PLACE_MAX_W * PLACE_MAX_H),   // the list place + 1 of the bush on a tile, 0 for none
    veilable: new Uint8Array(PLACE_MAX_W * PLACE_MAX_H), walk_n: 0,
  };
}

// The bush on tile (x, y) as its place in the list, or -1. Off the grid is none.
export function level_feat_at(lv, x, y) {
  if (x < 0 || y < 0 || x >= lv.grid.w || y >= lv.grid.h) return -1;
  return lv.feat_at[y * lv.grid.w + x] - 1;
}

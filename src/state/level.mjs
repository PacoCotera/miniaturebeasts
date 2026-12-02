// What the rules read of one baked place: the walk grid and the blocking table, the bush list with its tile map,
// the tiles no Call could ever reach (they are never under the veil), how many tiles can be walked, and the line mask.
// Plain records and typed arrays. store/level.mjs fills it from a baked place; rules/lines.mjs is the one writer of the line mask and of the held set pieces.
import { PLACE_MAX_W, PLACE_MAX_H, FEAT_MAX, FEAT_BUSH, T_ROCK } from '../data/walk.mjs';

// An empty level record for a grid. `ground` gives the shell of a pod lying in the place, `land_word` the place's name the lines say.
export function level_new(grid, blocked, ground, land_word) {
  return {
    grid: grid, blocked: blocked, ground: ground, land_word: land_word,
    feat_n: 0, feat_kind: new Uint8Array(FEAT_MAX), feat_id: new Uint8Array(FEAT_MAX), feat_x: new Uint8Array(FEAT_MAX), feat_y: new Uint8Array(FEAT_MAX),
    feat_under: new Uint8Array(FEAT_MAX),   // what lies under a slab (UNDER_*)
    feat_held: new Uint8Array(FEAT_MAX),    // the kind of a piece a line stands over, held out of the lists (feat_kind is 0 for it) until the line draws back
    feat_at: new Uint8Array(PLACE_MAX_W * PLACE_MAX_H),   // the list place + 1 of the bush on a tile, 0 for none
    line: new Uint8Array(PLACE_MAX_W * PLACE_MAX_H),      // 1 on a tile a closed way in's line has turned to rock (the baked grid is never written)
    veilable: new Uint8Array(PLACE_MAX_W * PLACE_MAX_H), walk_n: 0,
  };
}

// The bush on tile (x, y) as its place in the list, or -1. Off the grid is none.
export function level_feat_at(lv, x, y) {
  if (x < 0 || y < 0 || x >= lv.grid.w || y >= lv.grid.h) return -1;
  return lv.feat_at[y * lv.grid.w + x] - 1;
}

// Does tile i of the grid walk? No for a kind that blocks and no for a tile under a line. The one place the rules ask.
export function level_walks(lv, i) {
  return lv.line[i] === 0 && lv.blocked[lv.grid.tiles[i]] === 0 ? 1 : 0;
}

// The kind of tile i as the page has it now: rock under a line, the baked kind elsewhere.
export function level_kind(lv, i) {
  return lv.line[i] === 1 ? T_ROCK : lv.grid.tiles[i];
}

// The writers, for rules/lines.mjs only. A line comes off whole and goes on again.
export function level_line_clear(lv) {
  lv.line.fill(0);
  for (let s = 0; s < lv.feat_n; s++) {
    if (lv.feat_held[s] === 0) continue;
    lv.feat_kind[s] = lv.feat_held[s];
    lv.feat_held[s] = 0;
    if (lv.feat_kind[s] === FEAT_BUSH) lv.feat_at[lv.feat_y[s] * lv.grid.w + lv.feat_x[s]] = s + 1;   // FEAT_BUSH: back in the tile map
  }
}

export function level_line_add(lv, i) {
  lv.line[i] = 1;
}

// A set piece under a line is held out of the lists; a bush leaves the tile map too.
export function level_feat_hold(lv, s) {
  lv.feat_held[s] = lv.feat_kind[s];
  if (lv.feat_kind[s] === FEAT_BUSH) lv.feat_at[lv.feat_y[s] * lv.grid.w + lv.feat_x[s]] = 0;
  lv.feat_kind[s] = 0;
}

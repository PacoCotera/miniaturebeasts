// What the rules read of one baked place, made once when it is loaded: the walk grid and the blocking table, the bush list with its tile map, the tiles no Call could ever reach
// (they are never under the veil), and how many tiles can be walked. Plain records and typed arrays; the rules never change it.
import { PLACE_MAX_W, PLACE_MAX_H, FEAT_MAX, FEAT_BUSH, CALL_R, CALL_D2 } from '../data/walk.mjs';

// Only a bush ('b') is a find of step 1c; the reference's other set pieces (cups, stones, strike marks) come with the steps that take them.
function feats_make(grid, lv) {
  let n = 0;
  for (let i = 0; i < grid.feats.length && n < FEAT_MAX; i++) {
    const f = grid.feats[i];
    if (f.kind !== 'b') continue;
    lv.feat_kind[n] = FEAT_BUSH;
    lv.feat_id[n] = Number(f.id.slice(1));
    lv.feat_x[n] = f.x;
    lv.feat_y[n] = f.y;
    lv.feat_at[f.y * grid.w + f.x] = n + 1;
    n += 1;
  }
  lv.feat_n = n;
}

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

// grid: place.grid from baked_place_load; blocked: from baked_walk_load. Returns the level record.
export function level_make(grid, blocked) {
  const lv = {
    grid: grid, blocked: blocked,
    feat_n: 0, feat_kind: new Uint8Array(FEAT_MAX), feat_id: new Uint8Array(FEAT_MAX), feat_x: new Uint8Array(FEAT_MAX), feat_y: new Uint8Array(FEAT_MAX),
    feat_at: new Uint8Array(PLACE_MAX_W * PLACE_MAX_H),   // the list place + 1 of the bush on a tile, 0 for none
    veilable: new Uint8Array(PLACE_MAX_W * PLACE_MAX_H), walk_n: 0,
  };
  feats_make(grid, lv);
  veilable_make(grid, lv);
  return lv;
}

// The bush on tile (x, y) as its place in the list, or -1. Off the grid is none.
export function level_feat_at(lv, x, y) {
  if (x < 0 || y < 0 || x >= lv.grid.w || y >= lv.grid.h) return -1;
  return lv.feat_at[y * lv.grid.w + x] - 1;
}

// What the rules read of one baked place, made once when it is loaded: the walk grid and the blocking table, the bush list with its tile map, the tiles no Call could ever reach
// (they are never under the veil), and how many tiles can be walked. Plain records and typed arrays; the rules never change it.
import { PLACE_MAX_W, PLACE_MAX_H, FEAT_MAX, FEAT_BUSH, CALL_R, CALL_D2 } from '../data/walk.mjs';
import { WORD_LAND as LAND_WORD } from '../data/hold-words.mjs';
import { FEAT_SLAB, UNDER_NONE, UNDER_POD, UNDER_MAT, UNDER_FIND, GROUND_MEADOW, GROUND_POND, GROUND_ROCK, GROUND_WOOD, GROUND_CAVE } from '../data/hold.mjs';

// A bush ('b', step 1c) and a slab ('s', step 4) are the features the rules know; the reference's other set pieces (cups, stones, strike marks) come with the steps that take them.
// A bush stands on its tile for good and is in the tile map; a slab moves, so its tile is read from the game record (rules/slabs.mjs) and it is not in the map.
const UNDER_OF = { pod: UNDER_POD, mat: UNDER_MAT, find: UNDER_FIND };
function feats_make(grid, lv) {
  let n = 0;
  for (let i = 0; i < grid.feats.length && n < FEAT_MAX; i++) {
    const f = grid.feats[i];
    if (f.kind !== 'b' && f.kind !== 's') continue;
    lv.feat_kind[n] = f.kind === 'b' ? FEAT_BUSH : FEAT_SLAB;
    lv.feat_id[n] = Number(f.id.slice(1));
    lv.feat_x[n] = f.x;
    lv.feat_y[n] = f.y;
    lv.feat_under[n] = f.kind === 's' ? (UNDER_OF[f.under] || UNDER_NONE) : UNDER_NONE;
    if (f.kind === 'b') lv.feat_at[f.y * grid.w + f.x] = n + 1;
    n += 1;
  }
  lv.feat_n = n;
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

// grid: place.grid from baked_place_load; blocked: from baked_walk_load. Returns the level record; its ground gives the shell of a pod lying in the place, its land_word the place's name the lines say.
export function level_make(grid, blocked) {
  const lv = {
    grid: grid, blocked: blocked, ground: GROUND_OF[grid.name] === undefined ? GROUND_MEADOW : GROUND_OF[grid.name], land_word: LAND_WORD[grid.name] || LAND_WORD.meadow,
    feat_n: 0, feat_kind: new Uint8Array(FEAT_MAX), feat_id: new Uint8Array(FEAT_MAX), feat_x: new Uint8Array(FEAT_MAX), feat_y: new Uint8Array(FEAT_MAX),
    feat_under: new Uint8Array(FEAT_MAX),   // what lies under a slab (UNDER_*)
    feat_at: new Uint8Array(PLACE_MAX_W * PLACE_MAX_H),   // the list place + 1 of the bush on a tile, 0 for none
    veilable: new Uint8Array(PLACE_MAX_W * PLACE_MAX_H), walk_n: 0,
  };
  if (!grid.raised) grid.raised = new Uint8Array(grid.w * grid.h);   // a grid made without raised land (a test's, or a place baked before step 4) has none
  feats_make(grid, lv);
  veilable_make(grid, lv);
  return lv;
}

// The bush on tile (x, y) as its place in the list, or -1. Off the grid is none.
export function level_feat_at(lv, x, y) {
  if (x < 0 || y < 0 || x >= lv.grid.w || y >= lv.grid.h) return -1;
  return lv.feat_at[y * lv.grid.w + x] - 1;
}

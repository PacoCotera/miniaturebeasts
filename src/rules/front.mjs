// What stands on the tile the explorer faces, in the order the reference's occupant() looks: a slab or a bush, then a pod, then the old tile of a slab that left something, then a fruit on the ground.
// A pure read: it fills a small record the caller owns (kind, the place in the list, the tile) and writes nothing.
import { DIR_DX, DIR_DY } from '../data/walk.mjs';
import { game_here } from '../state/game.mjs';
import { level_feat_at } from '../state/level.mjs';
import { slabs_at, slabs_left_at } from './slabs.mjs';
import { pods_at } from './pods.mjs';
import { fruit_at } from '../state/fruit.mjs';

export const FRONT_NONE = 0;
export const FRONT_BUSH = 1;
export const FRONT_SLAB = 2;
export const FRONT_POD = 3;
export const FRONT_SLAB_LEFT = 4;
export const FRONT_LOIKA = 5;      // a wild Loika; slot is her place in the creature list
export const FRONT_FRUIT = 6;      // a fruit lying on the ground; slot is its place in the place's fruit list

export function front_new() {
  return { kind: FRONT_NONE, slot: -1, x: -1, y: -1 };
}

// The thing on tile (x, y), whatever it is. `out.slot` is its place in the level's list (a bush or a slab) or in the pod list.
export function front_at(g, lv, x, y, out) {
  const pl = game_here(g);
  out.kind = FRONT_NONE;
  out.slot = -1;
  out.x = x;
  out.y = y;
  if (x < 0 || y < 0 || x >= lv.grid.w || y >= lv.grid.h) return;
  for (let i = 0; i < pl.cr_n; i++) {   // the reference's occupant() looks at the creatures before the place's finds
    if (pl.cr_x[i] === x && pl.cr_y[i] === y) { out.kind = FRONT_LOIKA; out.slot = i; return; }
  }
  let slot = level_feat_at(lv, x, y);
  if (slot >= 0) { out.kind = FRONT_BUSH; out.slot = slot; return; }
  slot = slabs_at(g, lv, x, y);
  if (slot >= 0) { out.kind = FRONT_SLAB; out.slot = slot; return; }
  slot = pods_at(g, x, y);
  if (slot >= 0) { out.kind = FRONT_POD; out.slot = slot; return; }
  slot = slabs_left_at(g, lv, x, y);
  if (slot >= 0) { out.kind = FRONT_SLAB_LEFT; out.slot = slot; return; }
  slot = fruit_at(pl.fruit, x, y);
  if (slot >= 0) { out.kind = FRONT_FRUIT; out.slot = slot; }
}

export function front_find(g, lv, out) {
  front_at(g, lv, g.x + DIR_DX[g.facing], g.y + DIR_DY[g.facing], out);
}

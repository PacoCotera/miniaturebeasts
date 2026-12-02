// Where a step across a place's edge puts him: the tile the grids give (edge_landing) when nothing stands on it, else the reference's entryPoint search: the walkable tile nothing stands on and no crown hangs
// over, on the ground the way in leads to, nearest the tile across (the row or column he left on, clamped to the place), first along the edge crossed and then anywhere, ties to the lower tile index.
// What stands on a tile is the one query (stand_on) as the reference's occupant reads it: a Loika not hiding, a set piece, a pod, a slab and what it left, a fruit; the explorer himself never counts.
// Reads state/ and the level record, writes nothing.
import { DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT } from '../data/walk.mjs';
import { level_feat_at } from '../state/level.mjs';
import { stand_on, STAND_PIECE, STAND_LOIKA_OUT, STAND_POD, STAND_SLAB, STAND_LEFT, STAND_FRUIT } from './stand.mjs';

const TAKEN = STAND_PIECE | STAND_LOIKA_OUT | STAND_POD | STAND_SLAB | STAND_LEFT | STAND_FRUIT;
const COMP_SIDE_OF_DIR = [1, 0, 3, 2];   // the way in by a step up is the south side's ground (grid.comp_side: north, south, west, east)

function clamp(k, n) {
  return k < 0 ? 0 : k >= n ? n - 1 : k;
}

// Is tile (x, y) of the place `lv` taken, for a way in?
export function landing_taken(g, lv, x, y) {
  return (stand_on(g, lv, x, y, -1) & TAKEN) !== 0 || level_feat_at(lv, x, y) >= 0;
}

// The best tile of one try: edge_only keeps to the row or column of the tile across. Returns y * 256 + x or -1.
function nearest(g, lv, dir, tx, ty, want, edge_only) {
  const grid = lv.grid;
  const vert = dir === DIR_UP || dir === DIR_DOWN;
  let best = -1;
  let best_d = 1 << 30;
  for (let pass = 0; pass < 2 && best < 0; pass++) {
    for (let y = 0; y < grid.h; y++) {
      for (let x = 0; x < grid.w; x++) {
        const i = y * grid.w + x;
        if (!grid.reach[i] || (pass === 0 && !grid.clear[i]) || (want && grid.compId[i] !== want)) continue;
        if (edge_only && (vert ? y !== ty : x !== tx)) continue;
        if (landing_taken(g, lv, x, y)) continue;
        const d = (x - tx) * (x - tx) + (y - ty) * (y - ty);
        if (d < best_d) { best_d = d; best = y * 256 + x; }
      }
    }
  }
  return best;
}

// The landing of a crossing toward dir into `lv`: `land` is the tile the grids give (y * 256 + x), `along` the row or column he left on. Returns y * 256 + x.
export function landing_of(g, lv, dir, land, along) {
  if (!landing_taken(g, lv, land & 255, land >> 8)) return land;
  const grid = lv.grid;
  const tx = dir === DIR_RIGHT ? 0 : dir === DIR_LEFT ? grid.w - 1 : clamp(along, grid.w);
  const ty = dir === DIR_DOWN ? 0 : dir === DIR_UP ? grid.h - 1 : clamp(along, grid.h);
  const want = grid.comp_side[COMP_SIDE_OF_DIR[dir]];
  let at = nearest(g, lv, dir, tx, ty, want, 1);
  if (at < 0) at = nearest(g, lv, dir, tx, ty, want, 0);
  return at >= 0 ? at : grid.spawn_y * 256 + grid.spawn_x;
}

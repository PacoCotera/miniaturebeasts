// The pods the Station gives back to the wild (step 9g): the reference's syncStation `returned` rows and the place's ensureLive, in whole numbers. A returned pod is taken in at a dock between expeditions, each once by
// its number, and waits in the dock's own list (state/dock.mjs pend_*) with the cell it goes back to; the first time he comes into that place it is buried 3 to 6 tiles from where he came in, so the first Call can find
// it (the reference's x -1 pod and findSlotFor / freeSpot). Writes only through state/; events out: EV_POD_RETURNED (a = the cell).
import { MAP_CELLS } from '../data/expedition.mjs';
import { EV_POD_RETURNED } from '../data/codes.mjs';
import { RET_MAX } from '../data/dock.mjs';
import { PLACE_MAX_W, PLACE_MAX_H } from '../data/walk.mjs';
import { HOW_GROUND, IDK_RETURNED, NOSTAND, WORLD_POD_MAX } from '../data/hold.mjs';
import { game_emit, game_here } from '../state/game.mjs';
import { dock_pend_put, dock_set_ret_seen, dock_pend_remove } from '../state/dock.mjs';
import { podw_put, podw_set_id, podw_at } from '../state/hold.mjs';
import { level_feat_at, level_walks } from '../state/level.mjs';
import { dice_start, dice_str, dice_int, dice_end } from './dice.mjs';
import { creatures_stand_at } from './creatures.mjs';
import { slabs_at, slabs_left_at } from './slabs.mjs';

const NEAR_MIN = 3;   // a buried pod lies this far from where he came in at least, and
const NEAR_MAX = 6;   // this far at most (Chebyshev tiles)

// ---------------------------------------------------------------- taking them in
// The pods of the Station's words above the number the Companion has taken in, in the order of their numbers, each once. Between expeditions only (the caller returns before this mid-expedition, so none changes a
// place under a docked field). A pod for no cell is taken in and forgotten, as the reference's; a full waiting list leaves the rest for the next dock.
export function dock_take_returned(g, inn) {
  const d = g.dock;
  for (;;) {
    let next = -1;
    for (let k = 0; k < inn.ret_n; k++) {
      if (inn.ret_seq[k] <= d.ret_seen) continue;
      if (next < 0 || inn.ret_seq[k] < inn.ret_seq[next]) next = k;
    }
    if (next < 0) return;
    const cell = inn.ret_cell[next];
    if (cell < 0 || cell >= MAP_CELLS) {
      dock_set_ret_seen(d, inn.ret_seq[next]);
      continue;
    }
    if (d.pend_n >= RET_MAX) return;
    dock_pend_put(d, inn.ret_seq[next], inn.ret_sp[next], inn.ret_ground[next], inn.ret_gs[next], cell, inn.ret_shed[next]);
    game_emit(g, EV_POD_RETURNED, cell, 0);
  }
}

// ---------------------------------------------------------------- burying them
// Can a pod lie on tile (x, y): ground he can reach, not a kind nobody stands on, no bush, no Loika, no pod, no slab, nothing a slab left, and not where he stands.
function tile_free(g, lv, x, y) {
  return tile_ground(lv, x, y) && tile_empty(g, lv, x, y) && (x !== g.x || y !== g.y) ? 1 : 0;
}

// Ground he can reach and stand on: on the grid, reached, not a blocked kind, not one nobody stands on.
function tile_ground(lv, x, y) {
  const grid = lv.grid;
  if (x < 0 || y < 0 || x >= grid.w || y >= grid.h) return 0;
  const kind = grid.tiles[y * grid.w + x];
  return grid.reach[y * grid.w + x] && level_walks(lv, y * grid.w + x) && !NOSTAND[kind] ? 1 : 0;
}

// Nothing on the tile: no bush, no Loika, no pod, no slab, nothing a slab left.
function tile_empty(g, lv, x, y) {
  if (level_feat_at(lv, x, y) >= 0 || creatures_stand_at(g, x, y)) return 0;
  return podw_at(game_here(g).pod, x, y) < 0 && slabs_at(g, lv, x, y) < 0 && slabs_left_at(g, lv, x, y) < 0 ? 1 : 0;
}

function dist2(x, y, ex, ey) {
  return (x - ex) * (x - ex) + (y - ey) * (y - ey);
}

// The free pod slot of the place nearest where he came in (the first of equals), or -1: the reference's findSlotFor.
function slot_spot(g, lv, ex, ey) {
  const slots = lv.pod_slots;   // the pod slots in force for the fit of the sides shut now
  let best = -1;
  let best_d = 0;
  for (let i = 0; slots && i < slots.length; i++) {
    if (!tile_free(g, lv, slots[i].x, slots[i].y)) continue;
    const d = dist2(slots[i].x, slots[i].y, ex, ey);
    if (best < 0 || d < best_d) { best = i; best_d = d; }
  }
  return best < 0 ? -1 : slots[best].y * 256 + slots[best].x;
}

function cheb(x, y, ex, ey) {
  const dx = x > ex ? x - ex : ex - x;
  const dy = y > ey ? y - ey : ey - y;
  return dx > dy ? dx : dy;
}

// A free tile 3 to 6 from where he came in, drawn from the realm's seed by the pod's number and place (the reference draws its own random stream: the tile may differ, never the rule), else the nearest free tile, or -1.
function ring_spot(g, lv, ex, ey, ret) {
  const grid = lv.grid;
  const found = { n: 0, near: -1, near_d: 0 };
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) ring_note(found, tile_free(g, lv, x, y), x, y, ex, ey);
  if (found.n === 0) return found.near;
  const pick = dice_end(dice_int(dice_int(dice_int(dice_str(dice_start(), 'ret'), g.trip.seed), ret), g.cell)) % found.n;
  return ring[pick];
}

const ring = new Uint16Array(PLACE_MAX_W * PLACE_MAX_H);   // the tiles of the ring found, y * 256 + x, in reading order

// One tile of the scan: a free one joins the ring when it is 3 to 6 from the way in, and is the nearest so far when no ring is found.
function ring_note(found, free, x, y, ex, ey) {
  if (!free) return;
  const c = cheb(x, y, ex, ey);
  if (c >= NEAR_MIN && c <= NEAR_MAX) { ring[found.n] = y * 256 + x; found.n += 1; }
  const d = dist2(x, y, ex, ey);
  if (found.near < 0 || d < found.near_d) { found.near = y * 256 + x; found.near_d = d; }
}

// He has come into the place of g.cell at (ex, ey): every pod waiting for it is buried, the first free pod slot nearest him or a tile 3 to 6 away. One that finds no room (the place holds WORLD_POD_MAX pods, or
// no free tile) is dropped, as the reference's "had no room in this place". Returns how many were buried.
export function dock_pods_place(g, lv, ex, ey) {
  const d = g.dock;
  const p = game_here(g).pod;
  let buried = 0;
  let i = 0;
  while (i < d.pend_n) {
    if (d.pend_cell[i] !== g.cell) { i += 1; continue; }
    let at = p.n < WORLD_POD_MAX ? slot_spot(g, lv, ex, ey) : -1;
    if (at < 0 && p.n < WORLD_POD_MAX) at = ring_spot(g, lv, ex, ey, d.pend_ret[i]);
    if (at >= 0) {
      podw_put(p, at & 255, at >> 8, d.pend_ground[i], HOW_GROUND);
      podw_set_id(p, p.n - 1, d.pend_sp[i], IDK_RETURNED, d.pend_shed[i], d.pend_ret[i], 0, d.pend_gs[i]);
      buried += 1;
    }
    dock_pend_remove(d, i);
  }
  return buried;
}

// The pods the Station gives back to the wild: the reference's syncStation `returned` rows and the place's ensureLive, in whole
// numbers. A returned pod is taken in at a dock between expeditions, each once by its number, and waits in the dock's own list
// (state/dock.mjs pend_*) with the cell it goes back to; the first time he comes into that place it is buried 3 to 6 tiles from where he
// came in, so the first Call can find it (the reference's x -1 pod and findSlotFor / freeSpot). Writes only through state/; events out:
// EV_POD_RETURNED (a = the cell).
import { MAP_CELLS } from '../data/expedition.mjs';
import { EV_POD_RETURNED } from '../data/codes.mjs';
import { PEND_MAX } from '../data/dock.mjs';
import { PLACE_MAX_W, PLACE_MAX_H } from '../data/walk.mjs';
import { HOW_GROUND, IDK_RETURNED, WORLD_POD_MAX } from '../data/hold.mjs';
import { game_emit, game_here } from '../state/game.mjs';
import { dock_pend_put, dock_set_ret_seen, dock_pend_remove } from '../state/dock.mjs';
import { podw_put, podw_set_id, podw_set_buried } from '../state/hold.mjs';
import { dice_start, dice_str, dice_int, dice_end } from './dice.mjs';
import { cheb } from './cheb.mjs';
import {
  stand_on, stand_ground, STAND_PIECE, STAND_LOIKA_OUT, STAND_PAWN, STAND_POD, STAND_SLAB, STAND_LEFT, STAND_FRUIT
} from './stand.mjs';

const NEAR_MIN = 3;   // a buried pod lies this far from where he came in at least, and
const NEAR_MAX = 6;   // this far at most (Chebyshev tiles)

// ---------------------------------------------------------------- taking them in
// The returned pod with the lowest number above the one already taken in, or -1 when there is none.
function returned_next(dock, inn) {
  let next = -1;
  for (let k = 0; k < inn.ret_n; k++) {
    if (inn.ret_seq[k] <= dock.ret_seen) continue;
    if (next < 0 || inn.ret_seq[k] < inn.ret_seq[next]) next = k;
  }
  return next;
}

// The pods of the Station's words above the number the Companion has taken in, in the order of their numbers, each once. Between
// expeditions only (the caller returns before this mid-expedition, so none changes a place under a docked field). A pod for no cell is
// taken in and forgotten, as the reference's; a full waiting list leaves the rest for the next dock.
export function dock_take_returned(game, inn) {
  const dock = game.dock;
  for (let next = returned_next(dock, inn); next >= 0; next = returned_next(dock, inn)) {
    const cell = inn.ret_cell[next];
    if (cell < 0 || cell >= MAP_CELLS) {
      dock_set_ret_seen(dock, inn.ret_seq[next]);
      continue;
    }
    if (dock.pend_n >= PEND_MAX) return;
    dock_pend_put(dock, {
      ret: inn.ret_seq[next], sp: inn.ret_sp[next], ground: inn.ret_ground[next], gs: inn.ret_gs[next], cell,
      atlas: game.trip.atlas, shed: inn.ret_shed[next],
    });
    game_emit(game, EV_POD_RETURNED, cell, 0);
  }
}

// ---------------------------------------------------------------- burying them
// Can a pod lie on tile (x, y): ground he can reach and stand on, no bush, no Loika in sight, no pod, no slab, nothing a slab
// left, and not where he stands.
export function tile_free(game, lv, x, y) {
  if (!stand_ground(lv, x, y) || !lv.grid.reach[y * lv.grid.width + x]) return 0;
  return stand_on(game, lv, x, y, -1) & (STAND_PIECE | STAND_LOIKA_OUT | STAND_PAWN | STAND_POD | STAND_SLAB | STAND_LEFT | STAND_FRUIT) ?
    0 :
    1;
}

function dist2(x, y, ex, ey) {
  return (x - ex) * (x - ex) + (y - ey) * (y - ey);
}

// The free pod slot of the place nearest where he came in (the first of equals), or -1: the reference's findSlotFor.
function slot_spot(game, lv, ex, ey) {
  // the pod slots in force for the fit of the sides shut now
  let best = -1;
  let best_d = 0;
  for (let i = 0; i < lv.pod_n; i++) {
    if (!tile_free(game, lv, lv.pod_x[i], lv.pod_y[i])) continue;
    const distance = dist2(lv.pod_x[i], lv.pod_y[i], ex, ey);
    if (best < 0 || distance < best_d) { best = i; best_d = distance; }
  }
  return best < 0 ? -1 : lv.pod_y[best] * 256 + lv.pod_x[best];
}

// A free tile 3 to 6 from where he came in, drawn from the realm's seed by the pod's number and place (the reference draws its own random
// stream: the tile may differ, never the rule), else the nearest free tile, or -1.
function ring_spot(game, lv, ex, ey, ret) {
  const grid = lv.grid;
  const found = { count: 0, near: -1, near_d: 0 };
  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) if (tile_free(game, lv, x, y)) ring_note(found, x, y, ex, ey);
  }
  if (found.count === 0) return found.near;
  const pick = dice_end(dice_int(dice_int(dice_int(dice_str(dice_start(), 'ret'), game.trip.seed), ret), game.cell)) % found.count;
  return ring[pick];
}

const ring = new Uint16Array(PLACE_MAX_W * PLACE_MAX_H);   // the tiles of the ring found, y * 256 + x, in reading order

// One free tile of the scan: it joins the ring when it is 3 to 6 from the way in, and is the nearest so far when no ring is found.
function ring_note(found, x, y, ex, ey) {
  const away = cheb(x, y, ex, ey);
  if (away >= NEAR_MIN && away <= NEAR_MAX) { ring[found.count] = y * 256 + x; found.count += 1; }
  const distance = dist2(x, y, ex, ey);
  if (found.near < 0 || distance < found.near_d) { found.near = y * 256 + x; found.near_d = distance; }
}

// He has come into the place of game.cell at (ex, ey): every pod waiting for it is buried, the first free pod slot nearest him or a tile
// 3 to 6 away. One that finds no room (the place holds WORLD_POD_MAX pods, or no free tile) is dropped, as the reference's "had no room in
// this place". Returns how many were buried.
export function dock_pods_place(game, lv, ex, ey) {
  const dock = game.dock;
  const pods = game_here(game).pod;
  let buried = 0;
  let i = 0;
  while (i < dock.pend_n) {
    if (dock.pend_cell[i] !== game.cell) { i += 1; continue; }
    let at = pods.count < WORLD_POD_MAX ? slot_spot(game, lv, ex, ey) : -1;
    if (at < 0 && pods.count < WORLD_POD_MAX) at = ring_spot(game, lv, ex, ey, dock.pend_ret[i]);
    if (at >= 0) {
      podw_put(pods, at & 255, at >> 8, dock.pend_ground[i], HOW_GROUND);
      podw_set_id(pods, pods.count - 1, {
        sp: dock.pend_sp[i], idk: IDK_RETURNED, ida: dock.pend_shed[i], idb: dock.pend_ret[i], name: 0, gs: dock.pend_gs[i],
      });
      podw_set_buried(pods, pods.count - 1, 1, 1);   // it lies hidden and buried until a Call finds it (the reference: h 1, bur 1)
      buried += 1;
    }
    dock_pend_remove(dock, i);
  }
  return buried;
}

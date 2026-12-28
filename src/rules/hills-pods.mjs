// The Hills' buried pods: about 4 places in 10 of the Hills hold one pod in the ground on the first visit, hidden and buried as a returned
// one is (rules/dock-return.mjs), on one of the place's own pod slots, of the kind a slab's pod would be. The seed, the land and the place
// draw it, so the same place gives the same answer; a place he has been in is never laid again, and a dug pod leaves the list, so nothing
// is dug twice. Writes only through state/.
import { HILLS_POD_TENTHS, HILLS_POD_ID, HOW_GROUND, IDK_GROUND, WORLD_POD_MAX } from '../data/hold.mjs';
import { game_here } from '../state/game.mjs';
import { podw_put, podw_set_id, podw_set_buried } from '../state/hold.mjs';
import { dice_draw_isii } from './dice.mjs';
import { pods_slab_kind } from './pods.mjs';
import { tile_free } from './dock-return.mjs';

const free_slots = new Int32Array(64);   // the free pod slots of the place, as y * 256 + x, in the level's order

// He comes into the Hills' place `game.cell` for the first time: 4 times in 10 a pod is buried on one of its free pod slots. Returns 1
// when one was laid and 0 when none was, so the caller may count them.
export function hills_pod_place(game, lv) {
  const seed = game.trip.seed;
  if (dice_draw_isii(seed, 'hillpod', game.trip.atlas, game.cell) % 10 >= HILLS_POD_TENTHS) return 0;
  const pods = game_here(game).pod;
  if (pods.count >= WORLD_POD_MAX) return 0;
  let free = 0;
  for (let i = 0; i < lv.pod_n && free < free_slots.length; i++) {
    if (tile_free(game, lv, lv.pod_x[i], lv.pod_y[i])) { free_slots[free] = lv.pod_y[i] * 256 + lv.pod_x[i]; free += 1; }
  }
  if (free === 0) return 0;
  const at = free_slots[dice_draw_isii(seed, 'hillslot', game.trip.atlas, game.cell) % free];
  podw_put(pods, at & 255, at >> 8, lv.ground, HOW_GROUND);
  podw_set_id(pods, pods.count - 1, {
    sp: pods_slab_kind(game.roster, seed, game.cell, 0), idk: IDK_GROUND, ida: 0, idb: HILLS_POD_ID + game.cell, name: 0, gs: 0,
  });
  podw_set_buried(pods, pods.count - 1, 1, 1);
  return 1;
}

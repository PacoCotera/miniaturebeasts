// The Call's lead (the reference's leadWay, index.html f901589): after a Call here, with nothing to take in sight in this place, the check
// button points on, toward the nearest thing to take seen in a place already walked in this reach, else toward the nearest side of this
// place that leads on to a cell of the reach not walked yet. A pure read: it answers a way (a WAY_ code, 0 for none) and writes nothing. A
// buried pod's beat (rules/idle-beat.mjs) leads first, wherever the pod lies.
import { MAP_W, MAP_H, REACH_MAX } from '../data/expedition.mjs';
import { WAY_N, WAY_E, WAY_S, WAY_W } from '../data/walk.mjs';
import { PLACE_SIDE_N, PLACE_SIDE_S, PLACE_SIDE_W, PLACE_SIDE_E } from '../data/place-file.mjs';
import { FEAT_SLAB } from '../data/hold.mjs';
import { game_place, game_here } from '../state/game.mjs';
import { realm_start_index, realm_cheb } from '../state/realm.mjs';
import { seen_is_seen_in } from './seen.mjs';
import { near_reachable } from './near.mjs';
import { idle_way_of } from './idle-way.mjs';
import { beat_way } from './idle-beat.mjs';
import { game_set_lead } from '../state/lead.mjs';

// How many finds of the reference's FINDS list lie in sight in the place of `cell`: the pods on a lifted tile with ground to reach it, and
// what a pushed slab left on its old tile.
function lead_finds(game, world, cell) {
  const lv = world.lv[cell];
  const pl = game_place(game, cell);
  let found = 0;
  for (let i = 0; i < pl.pod.n; i++) {
    if (pl.pod.hid[i] === 0 && seen_is_seen_in(game, cell, lv, pl.pod.x[i], pl.pod.y[i]) && near_reachable(lv, pl.pod.x[i], pl.pod.y[i]))
      found += 1;
  }
  for (let feature = 0; feature < lv.feat_n; feature++) {
    if (lv.feat_kind[feature] !== FEAT_SLAB || pl.slab.left[feature] <= 0) continue;
    const x = lv.feat_x[feature];
    const y = lv.feat_y[feature];
    if (seen_is_seen_in(game, cell, lv, x, y) && near_reachable(lv, x, y)) found += 1;
  }
  return found;
}

// Whether the cell is one of the reach of the start he set out from (the places the Probe walks to).
function reach_has(world, start, cell) {
  for (let k = 0; k < world.realm.reach_n[start]; k++) if (world.realm.reach[start * REACH_MAX + k] === cell) return 1;
  return 0;
}

// The nearest thing to take in a place of the reach he has walked in: the way to its cell, or 0. The first of the nearest in the reach's
// order wins a tie (the reference keeps the earlier).
function lead_take(game, world, start) {
  let best = -1;
  let best_d = 0;
  for (let k = 0; k < world.realm.reach_n[start]; k++) {
    const cell = world.realm.reach[start * REACH_MAX + k];
    if (cell === game.cell || !game.been[cell] || world.lv[cell] === null || lead_finds(game, world, cell) === 0) continue;
    const distance = realm_cheb(cell, game.cell);
    if (best < 0 || distance < best_d) { best = cell; best_d = distance; }
  }
  if (best < 0) return 0;
  return idle_way_of((best % MAP_W) - (game.cell % MAP_W), ((best / MAP_W) | 0) - ((game.cell / MAP_W) | 0));
}

// The way a side of the place lies (N, S, W or E as the baked openings name it): the cell across, or -1 off the map; and the way word.
function side_cell(cell, side) {
  const x = (cell % MAP_W) + (side === PLACE_SIDE_W ? -1 : side === PLACE_SIDE_E ? 1 : 0);
  const y = ((cell / MAP_W) | 0) + (side === PLACE_SIDE_N ? -1 : side === PLACE_SIDE_S ? 1 : 0);
  return x < 0 || y < 0 || x >= MAP_W || y >= MAP_H ? -1 : y * MAP_W + x;
}

function side_way(side) {
  if (side === PLACE_SIDE_N) return WAY_N;
  if (side === PLACE_SIDE_S) return WAY_S;
  return side === PLACE_SIDE_W ? WAY_W : WAY_E;
}

// The nearest side of this place that leads on to a cell of the reach not walked yet. An opening's distance is how far its middle lies
// along the side from where he stands plus how far he is from the side (kept doubled: the middle may be half a tile). The first opening of
// the nearest wins a tie.
function lead_out(game, world, lv, start) {
  const grid = lv.grid;
  let way = 0;
  let best = -1;
  for (let i = 0; i < grid.open_n; i++) {
    const side = grid.open_side[i];
    const next_cell = side_cell(game.cell, side);
    if (next_cell < 0 || !reach_has(world, start, next_cell) || game.been[next_cell]) continue;
    const along = Math.abs(grid.open_from[i] + grid.open_to[i] - 2 * (side === PLACE_SIDE_N || side === PLACE_SIDE_S ? game.x : game.y));
    const across = side === PLACE_SIDE_N ? game.y
      : side === PLACE_SIDE_S ? grid.h - game.y
      : side === PLACE_SIDE_W ? game.x
      : grid.w - game.x;
    const score = along + 2 * across;
    if (best < 0 || score < best) { best = score; way = side_way(side); }
  }
  return way;
}

// How many pods lie in all the places (the reference's S.pods.length): the lead is kept until one is added or taken.
function lead_pods(game, world) {
  let found = 0;
  for (let i = 0; i < world.n; i++) found += game_place(game, world.cell[i]).pod.n;
  return found;
}

// The lead from where he stands, as a way (WAY_ code), or 0 for none. w is the places he may walk to (null: the one place alone, no lead).
// The first lead made after a Call is kept for the place and the Call while the pods lying and carried stay as they were, wherever he walks
// in the place meanwhile: it points where it did when it was made.
export function idle_lead(game, world, lv) {
  if (world === null || game.start_cell < 0 || game_here(game).calls === 0) return 0;
  const start = realm_start_index(world.realm, game.start_cell);
  if (start < 0 || lead_finds(game, world, game.cell) > 0) return 0;
  const pods = lead_pods(game, world);
  const kept = game.lead_way !== 0 && game.lead_cell === game.cell && game.lead_calls === game.calls;
  if (kept && game.lead_pods === pods && game.lead_held === game.hold.pod_n) return game.lead_way;
  const beat = beat_way(game, world);   // a buried pod's beat leads before anything else (the reference's leadWay puts it first)
  const take = beat !== 0 ? beat : lead_take(game, world, start);
  const way = take !== 0 ? take : lead_out(game, world, lv, start);
  game_set_lead(game, game.cell, game.calls, pods, game.hold.pod_n, way);
  return way;
}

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
  for (let i = 0; i < pl.pod.count; i++) {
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

// How far he is from the side of the place (N, S, W or E).
function side_across(game, grid, side) {
  if (side === PLACE_SIDE_N) return game.y;
  if (side === PLACE_SIDE_S) return grid.height - game.y;
  return side === PLACE_SIDE_W ? game.x : grid.width - game.x;
}

// Whether the opening on `side` leads on to a cell of the reach that he has not walked yet.
function opening_leads(game, world, start, side) {
  const next_cell = side_cell(game.cell, side);
  return next_cell >= 0 && reach_has(world, start, next_cell) && !game.been[next_cell];
}

// An opening's distance: how far its middle lies along the side from where he stands plus twice how far he is from the side (kept doubled:
// the middle may be half a tile).
function opening_score(game, grid, i) {
  const side = grid.open_side[i];
  const along_him = side === PLACE_SIDE_N || side === PLACE_SIDE_S ? game.x : game.y;
  return Math.abs(grid.open_from[i] + grid.open_to[i] - 2 * along_him) + 2 * side_across(game, grid, side);
}

// The nearest side of this place that leads on to a cell of the reach not walked yet. The first opening of the nearest wins a tie.
function lead_out(game, world, lv, start) {
  let way = 0;
  let best = -1;
  for (let i = 0; i < lv.grid.open_n; i++) {
    if (!opening_leads(game, world, start, lv.grid.open_side[i])) continue;
    const score = opening_score(game, lv.grid, i);
    if (best < 0 || score < best) { best = score; way = side_way(lv.grid.open_side[i]); }
  }
  return way;
}

// How many pods lie in all the places (the reference's S.pods.length): the lead is kept until one is added or taken.
function lead_pods(game, world) {
  let found = 0;
  for (let i = 0; i < world.count; i++) found += game_place(game, world.cell[i]).pod.count;
  return found;
}

// Whether the lead made after the first Call here still stands: the place, the Calls and the pods lying and carried are as they were.
function lead_kept(game, pods) {
  const made_here = game.lead_way !== 0 && game.lead_cell === game.cell && game.lead_calls === game.calls;
  return made_here && game.lead_pods === pods && game.lead_held === game.hold.pod_n;
}

// The lead made now: a buried pod's beat first (the reference's leadWay puts it first), else a take, else the nearest opening on.
function lead_made(game, world, lv, start) {
  const beat = beat_way(game, world);
  if (beat !== 0) return beat;
  const take = lead_take(game, world, start);
  return take !== 0 ? take : lead_out(game, world, lv, start);
}

// The lead from where he stands, as a way (WAY_ code), or 0 for none. w is the places he may walk to (null: the one place alone, no lead).
// The first lead made after a Call is kept for the place and the Call while the pods lying and carried stay as they were, wherever he walks
// in the place meanwhile: it points where it did when it was made.
export function idle_lead(game, world, lv) {
  if (world === null || game.start_cell < 0 || game_here(game).calls === 0) return 0;
  const start = realm_start_index(world.realm, game.start_cell);
  if (start < 0 || lead_finds(game, world, game.cell) > 0) return 0;
  const pods = lead_pods(game, world);
  if (lead_kept(game, pods)) return game.lead_way;
  const way = lead_made(game, world, lv, start);
  game_set_lead(game, { cell: game.cell, calls: game.calls, pods, held: game.hold.pod_n, way });
  return way;
}

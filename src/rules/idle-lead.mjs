// The Call's lead (the reference's leadWay, index.html f901589): after a Call here, with nothing to take in sight in this place, the check button points on, toward the nearest thing to take seen in a place
// already walked in this reach, else toward the nearest side of this place that leads on to a cell of the reach not walked yet. A pure read: it answers a way (a WAY_ code, 0 for none) and writes nothing.
// A buried pod's beat (rules/idle-beat.mjs) leads first, wherever the pod lies.
import { MAP_W, MAP_H, REACH_MAX } from '../data/expedition.mjs';
import { WAY_N, WAY_E, WAY_S, WAY_W } from '../data/walk.mjs';
import { FEAT_SLAB } from '../data/hold.mjs';
import { game_place, game_here } from '../state/game.mjs';
import { realm_start_index } from '../state/realm.mjs';
import { seen_is_seen_in } from './seen.mjs';
import { near_reachable } from './near.mjs';
import { idle_way_of } from './idle-way.mjs';
import { beat_way } from './idle-beat.mjs';
import { game_set_lead } from '../state/lead.mjs';

// How many finds of the reference's FINDS list lie in sight in the place of `cell`: the pods on a lifted tile with ground to reach it, and what a pushed slab left on its old tile.
function lead_finds(g, w, cell) {
  const lv = w.lv[cell];
  const pl = game_place(g, cell);
  let n = 0;
  for (let i = 0; i < pl.pod.n; i++) {
    if (pl.pod.hid[i] === 0 && seen_is_seen_in(g, cell, lv, pl.pod.x[i], pl.pod.y[i]) && near_reachable(lv, pl.pod.x[i], pl.pod.y[i])) n += 1;
  }
  for (let s = 0; s < lv.feat_n; s++) {
    if (lv.feat_kind[s] !== FEAT_SLAB || pl.slab.left[s] <= 0) continue;
    if (seen_is_seen_in(g, cell, lv, lv.feat_x[s], lv.feat_y[s]) && near_reachable(lv, lv.feat_x[s], lv.feat_y[s])) n += 1;
  }
  return n;
}

function cheb(a, b) {
  const dx = Math.abs((a % MAP_W) - (b % MAP_W));
  const dy = Math.abs(((a / MAP_W) | 0) - ((b / MAP_W) | 0));
  return dx > dy ? dx : dy;
}

// Whether the cell is one of the reach of the start he set out from (the places the Probe walks to).
function reach_has(w, start, cell) {
  for (let k = 0; k < w.realm.reach_n[start]; k++) if (w.realm.reach[start * REACH_MAX + k] === cell) return 1;
  return 0;
}

// The nearest thing to take in a place of the reach he has walked in: the way to its cell, or 0. The first of the nearest in the reach's order wins a tie (the reference keeps the earlier).
function lead_take(g, w, start) {
  let best = -1;
  let best_d = 0;
  for (let k = 0; k < w.realm.reach_n[start]; k++) {
    const c = w.realm.reach[start * REACH_MAX + k];
    if (c === g.cell || !g.been[c] || w.lv[c] === null || lead_finds(g, w, c) === 0) continue;
    const d = cheb(c, g.cell);
    if (best < 0 || d < best_d) { best = c; best_d = d; }
  }
  if (best < 0) return 0;
  return idle_way_of((best % MAP_W) - (g.cell % MAP_W), ((best / MAP_W) | 0) - ((g.cell / MAP_W) | 0));
}

// The way a side of the place lies (N, S, W or E as the baked openings name it): the cell across, or -1 off the map; and the way word.
function side_cell(cell, side) {
  const x = (cell % MAP_W) + (side === 'W' ? -1 : side === 'E' ? 1 : 0);
  const y = ((cell / MAP_W) | 0) + (side === 'N' ? -1 : side === 'S' ? 1 : 0);
  return x < 0 || y < 0 || x >= MAP_W || y >= MAP_H ? -1 : y * MAP_W + x;
}

function side_way(side) {
  if (side === 'N') return WAY_N;
  if (side === 'S') return WAY_S;
  return side === 'W' ? WAY_W : WAY_E;
}

// The nearest side of this place that leads on to a cell of the reach not walked yet. An opening's distance is how far its middle lies along the side from where he stands plus how far he is from the side
// (kept doubled: the middle may be half a tile). The first opening of the nearest wins a tie.
function lead_out(g, w, lv, start) {
  const grid = lv.grid;
  let way = 0;
  let best = -1;
  for (let i = 0; i < grid.openings.length; i++) {
    const o = grid.openings[i];
    const c = side_cell(g.cell, o.side);
    if (c < 0 || !reach_has(w, start, c) || g.been[c]) continue;
    const along = Math.abs(o.from + o.to - 2 * (o.side === 'N' || o.side === 'S' ? g.x : g.y));
    const across = o.side === 'N' ? g.y : o.side === 'S' ? grid.h - g.y : o.side === 'W' ? g.x : grid.w - g.x;
    const d = along + 2 * across;
    if (best < 0 || d < best) { best = d; way = side_way(o.side); }
  }
  return way;
}

// How many pods lie in all the places (the reference's S.pods.length): the lead is kept until one is added or taken.
function lead_pods(g, w) {
  let n = 0;
  for (let i = 0; i < w.n; i++) n += game_place(g, w.cell[i]).pod.n;
  return n;
}

// The lead from where he stands, as a way (WAY_ code), or 0 for none. w is the places he may walk to (null: the one place alone, no lead). The first lead made after a Call is kept for the place and the Call
// while the pods lying and carried stay as they were, wherever he walks in the place meanwhile: it points where it did when it was made.
export function idle_lead(g, w, lv) {
  if (w === null || g.start_cell < 0 || game_here(g).calls === 0) return 0;
  const start = realm_start_index(w.realm, g.start_cell);
  if (start < 0 || lead_finds(g, w, g.cell) > 0) return 0;
  const pods = lead_pods(g, w);
  if (g.lead_way !== 0 && g.lead_cell === g.cell && g.lead_calls === g.calls && g.lead_pods === pods && g.lead_held === g.hold.pod_n) return g.lead_way;
  const beat = beat_way(g, w);   // a buried pod's beat leads before anything else (the reference's leadWay puts it first)
  const take = beat !== 0 ? beat : lead_take(g, w, start);
  const way = take !== 0 ? take : lead_out(g, w, lv, start);
  game_set_lead(g, g.cell, g.calls, pods, g.hold.pod_n, way);
  return way;
}

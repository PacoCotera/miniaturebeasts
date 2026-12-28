// What stands on the tile the explorer faces, in the order the reference's occupant() looks: her pod (a pod with a Loika in it) first,
// before a dew cup or a mark on its tile; then a slab or a bush, then any pod, then the old tile of a slab that left something, then a
// fruit on the ground. A pure read: it fills a small record the caller owns (kind, the place in the list, the tile) and writes nothing.
import { DIR_DX, DIR_DY } from '../data/walk.mjs';
import { SP_FLAGS, SPF_ROUTINE } from '../data/species.mjs';
import { game_here } from '../state/game.mjs';
import { grid_holds } from '../state/grid.mjs';
import { level_feat_at, level_piece_at } from '../state/level.mjs';
import { FEAT_STONE, FEAT_CUP, feat_is_cave } from '../data/pieces.mjs';
import { tuft_at } from '../state/pieces.mjs';
import { cassette_at } from '../state/cassette.mjs';
import { pods_at } from './pods.mjs';
import { round_pod_watched } from './pod-stop.mjs';
import { fruit_at } from '../state/fruit.mjs';
import { NO_LOIKA } from '../data/night.mjs';
import { slabs_at, slabs_left_at } from './stand.mjs';
import { partner_stands } from './partner.mjs';

export const FRONT_NONE = 0;
export const FRONT_BUSH = 1;
export const FRONT_SLAB = 2;
export const FRONT_POD = 3;
export const FRONT_SLAB_LEFT = 4;
export const FRONT_LOIKA = 5;      // a wild Loika; slot is her place in the creature list
export const FRONT_FRUIT = 6;      // a fruit lying on the ground; slot is its place in the place's fruit list

export const FRONT_STONE = 7;      // a stone: slot is its place in the level's list
export const FRONT_CUP = 8;        // a dew cup: slot is its place in the level's list
export const FRONT_MARK = 9;       // a strike mark: slot is its place in the level's list
export const FRONT_TUFT = 10;      // a tuft lying on the ground: slot is its place in the place's tuft list
export const FRONT_CASSETTE = 11;  // a cassette lying on the ground: slot is its number in the realm's set
export const FRONT_PARTNER = 12;   // her partner, told to stay, waiting on the tile

// Whether a thing of this kind stops a step onto its tile as the walk stands now: what was in front before the stone family. A stone stops
// the step too, but rules/walk.mjs asks for it by FRONT_STONE (a fruit's press reads this one); a mark, a cup's and a tuft's tile are
// walked as before (the reference refuses a mark and a cup: that is the pieces jobs' to make, with their other rules).
export function front_stops(kind) {
  return (kind !== FRONT_NONE && kind < FRONT_STONE) || kind === FRONT_PARTNER ? 1 : 0;
}

export function front_new() {
  return { kind: FRONT_NONE, slot: -1, x: -1, y: -1 };
}

// The creature standing on tile (x, y) as its place in the place's list, or -1. One that keeps no routine has its own rows (the next
// species jobs) and is none here.
function creature_on(pl, x, y) {
  for (let i = 0; i < pl.cr_n; i++) {
    if ((SP_FLAGS[pl.cr_sp[i]] & SPF_ROUTINE) !== 0 && pl.cr_x[i] === x && pl.cr_y[i] === y) return i;
  }
  return -1;
}

// The pod on tile (x, y) as its place in the list, or -1: one in sight, or one buried where a wild Untuva has stopped over it (she shows
// him where it lies, and he may dig it).
export function front_pod_at(game, x, y) {
  const shown = pods_at(game, x, y);
  const pods = game_here(game).pod;
  for (let k = 0; shown < 0 && k < pods.count; k++) {
    if (pods.x[k] === x && pods.y[k] === y && pods.bur[k] === 1 && round_pod_watched(game, k) === 1) return k;
  }
  return shown;
}

// The thing on tile (x, y), whatever it is. `out.slot` is its place in the level's list (a bush or a slab) or in the pod list.
export function front_at(game, lv, x, y, out) {
  out.kind = FRONT_NONE;
  out.slot = -1;
  out.x = x;
  out.y = y;
  if (!grid_holds(lv.grid, x, y)) return;
  let slot = creature_on(game_here(game), x, y);   // the reference's occupant() looks at the creatures before the place's finds
  if (slot >= 0) { out.kind = FRONT_LOIKA; out.slot = slot; return; }
  if (partner_stands(game, x, y) === 1) { out.kind = FRONT_PARTNER; return; }
  slot = front_pod_at(game, x, y);   // her pod comes first, whatever else lies on its tile (a dew cup, a mark): that is taken after her
  if (slot >= 0 && game_here(game).pod.loika[slot] !== NO_LOIKA) { out.kind = FRONT_POD; out.slot = slot; return; }
  slot = level_feat_at(lv, x, y);
  if (slot >= 0) { out.kind = FRONT_BUSH; out.slot = slot; return; }
  slot = slabs_at(game, lv, x, y);
  if (slot >= 0) { out.kind = FRONT_SLAB; out.slot = slot; return; }
  // a stone, a cup or a mark, the reference's set pieces: after the bushes and slabs of its feats, before a pod
  slot = level_piece_at(lv, x, y, 1);
  if (slot >= 0 && !feat_is_cave(lv.feat_kind[slot])) { out.kind = piece_front(lv.feat_kind[slot]); out.slot = slot; return; }
  front_last(game, lv, x, y, out);
}

// The last of the occupants: a pod, what a slab left, a fruit of the ground, a tuft, then a cassette.
function front_last(game, lv, x, y, out) {
  const pl = game_here(game);
  let slot = front_pod_at(game, x, y);
  if (slot >= 0) { out.kind = FRONT_POD; out.slot = slot; return; }
  slot = slabs_left_at(game, lv, x, y);
  if (slot >= 0) { out.kind = FRONT_SLAB_LEFT; out.slot = slot; return; }
  slot = fruit_at(pl.fruit, x, y);
  if (slot >= 0) { out.kind = FRONT_FRUIT; out.slot = slot; return; }
  slot = tuft_at(pl.piece, x, y);   // a tuft comes after the fruit
  if (slot >= 0) { out.kind = FRONT_TUFT; out.slot = slot; return; }
  slot = cassette_at(game.cassette, game.trip.atlas, game.cell, x, y);   // a cassette lies after the tuft
  if (slot >= 0) { out.kind = FRONT_CASSETTE; out.slot = slot; }
}

// The front kind of a set piece of the level's list.
function piece_front(feat_kind) {
  return feat_kind === FEAT_STONE ? FRONT_STONE : feat_kind === FEAT_CUP ? FRONT_CUP : FRONT_MARK;
}

export function front_find(game, lv, out) {
  front_at(game, lv, game.x + DIR_DX[game.facing], game.y + DIR_DY[game.facing], out);
}

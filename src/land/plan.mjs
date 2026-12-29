// A place's plan (reference gen7/places.mjs:1-286, 288-304: planOf, build, maskFn): what a cell holds, in three steps.
//   1. Structure. From the terrain alone (no prop exists yet): the ways in, the walking distance from them, and the spine (the shortest
//   paths
//      joining the ways in and the ways up).
//   2. Set pieces, from the stamps: the overhang under a south face run, the heart, and a smaller spot besides, each placed by distance
//   to the
//      spine and the ways in and by sight from a way in.
//   3. Scenery last: `land_mask` gives the decor, for any world tile, the quiet ring round each spot, the spine and the heart's sight
//   line to
//      keep clear.
// Every plan is in the cell's frame: the cell and its one-tile apron, PW x PH tiles (plan-k.mjs).
//
// The decor and the plans ask each other, and never go round: the decor's land record asks `land_mask` for a tile's ring; a plan is made
// from the cell's own terrain (land_cell), the landmarks and the decor's Hollow Tree sites, and the sites read only the terrain, never the
// props or the mask. So the mask asks a plan, the plan asks the decor for its sites, and the sites ask the terrain: the chain ends there.
// The plans learn the decor once, by land_plan_rules, which is given the record the decor is made into.
//
//   land_plan_arrays(C)               makes the plans' record C.pl, once, with the context (ctx.mjs calls it)
//   land_plan_rules(C, stamps, D)     hands in the stamps (the parsed baked/land-rules/stamps.json) and the decor record D that
//                                     land_decor_make fills; once after land_ctx_new, before any plan
//   land_plan(C, X, Y)                the plan of the cell (X, Y) of the seed C holds (plan_new's record, rec.mjs), or null for a cell with
//                                     no place (outside the map, water, an island). Valid until the next land_plan call may take its slot
//   land_mask(L, gx, gy)              the mask of the land record L (world-read.mjs: its context is L.C) at the world tile (gx, gy): 0
//   free,
//                                     1 nothing tall, 2 nothing at all
// The cache is PLAN_SLOTS plans of fixed slots, by the cell's place in the realm (land_cell_slot); it never changes an answer (a slot that
// holds another cell is made again). A region's bake reads each of its cells with the eight round it, row by row: 3 rows of 16 cells and
// their rim are 54 cells in 54 different slots, so 64 slots hold a bake's plans once each.
import { MW, MH, ATLAS } from './realm-k.mjs';
import { CW, CH } from './levels-k.mjs';
import { L_WATER } from './realm-level-k.mjs';
import { land_cell, land_cell_slot } from './cell.mjs';
import { land_openings_new, land_openings } from './openings.mjs';
import { land_landmarks_new, land_cell_taken } from './landmarks.mjs';
import { land_stamps_make } from './plan-stamps.mjs';
import { land_frame, land_frame_lip, frame_tables, step_bits } from './plan-frame.mjs';
import { land_spine } from './plan-spine.mjs';
import { land_spots } from './plan-spots.mjs';
import { land_zone, zone_at } from './plan-zone.mjs';
import { plan_new, plan_work_new } from './plan-rec.mjs';
import { PLAN_SLOTS, PW, PH } from './plan-k.mjs';
import { SIDE_LEFT, SIDE_RIGHT } from './edge.mjs';

const KEY_SPAN = 4096;

export function land_plan_arrays(C) {
  const slots = [];
  for (let s = 0; s < PLAN_SLOTS; s++) slots.push(plan_new());
  C.pl = {
    tags: new Float64Array(PLAN_SLOTS).fill(NaN), slots, W: plan_work_new(), O: land_openings_new(), LM: land_landmarks_new(), ST: null,
    D: null, seed: -1, made: 0,
  };
}

export function land_plan_rules(C, stamps, D) {
  C.pl.ST = land_stamps_make(stamps);
  C.pl.D = D;
  D.cellTaken = (cell_x, cell_y) => land_cell_taken(C, D, cell_x, cell_y);
}

// ---- the ways in ----

// The area the openings read: the plan's frame, its terrain copied, its lip from the frame's classes.
function lip_of(W, x, y) {
  return land_frame_lip(W, x, y);
}

// A way in's tile on its side (the run's middle) or along it: the tiles of side runs a heart is seen from.
function side_tile(W, side, at, k) {
  const vert = side === SIDE_LEFT || side === SIDE_RIGHT;
  const x = vert ? at : k;
  const y = vert ? k : at;
  return W.walk[y * PW + x] === 1 ? y * PW + x : -1;
}

function entry_add(P, side, t, from, to) {
  const L = P.entries;
  if (L.n === L.side.length) {
    P.over++;
    return;
  }
  L.side[L.n] = side;
  L.x[L.n] = t % PW;
  L.y[L.n] = (t / PW) | 0;
  L.from[L.n] = from;
  L.to[L.n] = to;
  L.n++;
}

function sample_add(P, t) {
  const L = P.samples;
  if (t < 0) return;
  if (L.n === L.x.length) {
    P.over++;
    return;
  }
  L.x[L.n] = t % PW;
  L.y[L.n] = (t / PW) | 0;
  L.n++;
}

// The entry of a run (its middle tile, if it walks) and its samples: the middle, and for a run of 10 tiles or more the quarter points too.
function run_take(P, W, O, i) {
  const side = O.side[i];
  const from = O.from[i];
  const to = O.to[i];
  const m = (from + to) >> 1;
  const mid = side_tile(W, side, O.at[i], m);
  if (mid >= 0) entry_add(P, side, mid, from, to);
  if (to - from >= 9) {
    sample_add(P, side_tile(W, side, O.at[i], from + ((to - from) >> 2)));
    sample_add(P, side_tile(W, side, O.at[i], m));
    sample_add(P, side_tile(W, side, O.at[i], to - ((to - from) >> 2)));
  } else {
    sample_add(P, mid);
  }
}

function ways_in(C, P, W) {
  const O = C.pl.O;
  const area = { x0: 0, y0: 0, w: PW, h: PH, terrain: W.terrain, lip: lip_of, rec: W };
  P.entries.n = 0;
  P.samples.n = 0;
  land_openings(C, O, W.X, W.Y, area);
  for (let i = 0; i < O.n; i++) run_take(P, W, O, i);
}

// ---- the build ----

function ways_up(P, W) {
  const wus = W.A.wus;
  P.ways.n = Math.min(wus.length, P.ways.x.length);
  for (let i = 0; i < P.ways.n; i++) {
    P.ways.x[i] = wus[i].x;
    P.ways.y[i] = wus[i].y;
    P.ways.w[i] = wus[i].w;
    P.ways.h[i] = wus[i].h;
  }
}

function plan_reset(P, W, land) {
  P.X = W.X;
  P.Y = W.Y;
  P.x0 = W.x0;
  P.y0 = W.y0;
  P.land = land;
  P.ns = 0;
  P.line.n = 0;
  P.cand = -1;
  P.dest_kind = -1;
  P.dest_heart = -1;
  P.over = 0;
}

function plan_build(C, X, Y, land, P) {
  const W = C.pl.W;
  W.seed = C.seed;
  W.X = X;
  W.Y = Y;
  W.land = land;
  W.ST = C.pl.ST;
  W.over = 0;
  land_frame(C, W, land_cell(C, X, Y));
  plan_reset(P, W, land);
  frame_tables(P, W);
  step_bits(W);
  ways_up(P, W);
  ways_in(C, P, W);
  land_spine(P, W);
  land_spots(C, C.pl.D, P, W);
  land_zone(P, W);
  P.over += W.over;
}

// The land code of the cell (X, Y), -1 for a cell off the map, of water or on an island.
function land_code(C, X, Y) {
  if (X < 0 || Y < 0 || X >= MW * ATLAS || Y >= MH * ATLAS) return -1;
  const G = C.W.regions[Math.floor(Y / MH) * ATLAS + Math.floor(X / MW)];
  const c = (Y % MH) * MW + (X % MW);
  return G.land[c] === L_WATER || G.island[c] === 1 ? -1 : G.land[c];
}

export function land_plan(C, X, Y) {
  const land = land_code(C, X, Y);
  if (land < 0) return null;
  if (C.pl.seed !== C.seed) {
    C.pl.tags.fill(NaN);
    C.pl.seed = C.seed;
  }
  const s = land_cell_slot(X, Y, PLAN_SLOTS);
  const tag = Y * KEY_SPAN + X;
  if (C.pl.tags[s] === tag) return C.pl.slots[s];
  if (C.pl.ST === null) throw new Error('land_plan_rules has not been called for this context');
  C.pl.tags[s] = NaN;
  plan_build(C, X, Y, land, C.pl.slots[s]);
  C.pl.tags[s] = tag;
  C.pl.made++;
  return C.pl.slots[s];
}

// ---- the mask ----

export function land_mask(L, gx, gy) {
  const P = land_plan(L.C, Math.floor(gx / CW), Math.floor(gy / CH));
  return P === null ? 0 : zone_at(P, gx - P.x0, gy - P.y0);
}

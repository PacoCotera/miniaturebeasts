// A place record made by hand, for the tests that need a place of their own size: place_hand(w, h) is open ground of w x h tiles with every
// field of place_new() (store/place.mjs), and a test writes the layers and adds the pieces in the game's codes. The writer (land/place-pack.mjs)
// and the reader hold a place of 24 x 28 tiles and nothing else, and a small place is what makes a rule's case plain. A file of exports with no
// test in it, as the src/land/*-fixture.test.mjs are.
import { place_new } from './place.mjs';
import { APRON, FEAT_MAX } from '../data/walk.mjs';
import { GROUND_MEADOW } from '../data/hold.mjs';
import { PLACE_SIDE_N, PLACE_SIDE_S, PLACE_SIDE_W, PLACE_SIDE_E, PLACE_FIT_MAX } from '../data/place-file.mjs';
import { level_fit_put } from '../state/level.mjs';
import { level_make } from './level.mjs';

// Room for the pieces, the find slots, the pod slots and the openings of one fit: what a fit's list of pieces holds. A test adds to a list
// and the largest of them adds a few, so no list is made longer than the pieces' own.
const HAND_MAX = FEAT_MAX;
const LAYERS = ['tiles', 'reach', 'clear', 'shelter', 'press', 'steep', 'rim', 'comp', 'raised'];
const SIDE_LETTER = { [PLACE_SIDE_N]: 'N', [PLACE_SIDE_S]: 'S', [PLACE_SIDE_W]: 'W', [PLACE_SIDE_E]: 'E' };

// A fit's arrays, each of the most the lists hold, with nothing in them. The arrays are the ones place_new() made: its names, not a list of ours.
function fit_room(f) {
  for (const key of Object.keys(f)) if (f[key] instanceof Uint8Array) f[key] = new Uint8Array(HAND_MAX);
}

// A place of w x h tiles of open ground: every tile reached, no rim, no piece, no opening, meadow, the spawn at 0, 0, one fit of its own.
export function place_hand(w, h) {
  const p = place_new();
  p.ok = 1;
  p.w = w;
  p.h = h;
  p.apron = APRON;
  p.ground = GROUND_MEADOW;
  p.fit_n = 1;
  for (const name of LAYERS) p[name] = new Uint8Array(w * h);
  p.reach.fill(1);
  p.open_side = new Uint8Array(HAND_MAX);
  p.open_from = new Uint8Array(HAND_MAX);
  p.open_to = new Uint8Array(HAND_MAX);
  fit_room(p.fit[0]);
  return p;
}

// One more piece of fit `fit` (0 the place's own) at the end of its lists: `kind` is FEAT_*, `id` the number of the baked id (b3 is 3). Returns the
// piece's place in the list, or -1 and nothing added when the list is full. The order is the test's: the game's lists hold the bushes and slabs
// first, then the stones, cups and the cave's pieces, then the strike marks.
export function place_hand_piece(p, fit, kind, id, x, y) {
  const f = p.fit[fit];
  const s = f.feat_n;
  if (s >= HAND_MAX) return -1;
  f.feat_kind[s] = kind;
  f.feat_id[s] = id;
  f.feat_x[s] = x;
  f.feat_y[s] = y;
  f.feat_n += 1;
  return s;
}

// A find slot at x, y at the end of fit's list; `pearl` is 1 when its first kind is a pearl. Returns its place, or -1 when the list is full.
export function place_hand_find(p, fit, x, y, pearl) {
  const f = p.fit[fit];
  const s = f.find_n;
  if (s >= HAND_MAX) return -1;
  f.find_x[s] = x;
  f.find_y[s] = y;
  f.find_pearl[s] = pearl;
  f.find_n += 1;
  return s;
}

// A pod slot at x, y at the end of fit's list. Returns its place, or -1 when the list is full.
export function place_hand_pod(p, fit, x, y) {
  const f = p.fit[fit];
  const s = f.pod_n;
  if (s >= HAND_MAX) return -1;
  f.pod_x[s] = x;
  f.pod_y[s] = y;
  f.pod_n += 1;
  return s;
}

// An opening in `side` (PLACE_SIDE_*) from tile `from` to tile `to`. Returns its place, or -1 when the list is full.
export function place_hand_open(p, side, from, to) {
  const s = p.open_n;
  if (s >= HAND_MAX) return -1;
  p.open_side[s] = side;
  p.open_from[s] = from;
  p.open_to[s] = to;
  p.open_n += 1;
  return s;
}

// One more fit, with nothing in it: returns its number, or -1 when the place holds the most fits. The test sets p.fit_by to say which set of shut sides takes it.
export function place_hand_fit(p) {
  const n = p.fit_n;
  if (n >= PLACE_FIT_MAX) return -1;
  fit_room(p.fit[n]);
  p.fit_n += 1;
  return n;
}

// The level of the place, from the baker's grid that level_make reads: the nine layers under the baker's names (rimSteps, compId), the spawn, comp_side
// and the openings with the side's letter, no pieces. Each fit's pieces and slots go into the level's own fit records, which hold codes already, and the
// place's own fit comes in force.
export function place_hand_level(p, blocked) {
  const grid = {
    w: p.w, h: p.h, tiles: p.tiles, reach: p.reach, clear: p.clear, shelter: p.shelter, press: p.press, steep: p.steep,
    rimSteps: p.rim, compId: p.comp, raised: p.raised, spawn_x: p.spawn_x, spawn_y: p.spawn_y, comp_side: p.comp_side, openings: [],
  };
  for (let i = 0; i < p.open_n; i++) grid.openings.push({ side: SIDE_LETTER[p.open_side[i]], from: p.open_from[i], to: p.open_to[i] });
  const lv = level_make(grid, blocked);
  lv.ground = p.ground;
  lv.fit_n = p.fit_n;
  lv.fit_by.set(p.fit_by);
  for (let n = 0; n < p.fit_n; n++) {
    const f = p.fit[n];
    const e = lv.fit[n];
    for (const key of Object.keys(e)) if (e[key] instanceof Uint8Array) e[key].set(f[key]);
    e.feat_n = f.feat_n;
    e.find_slots = [];
    for (let i = 0; i < f.find_n; i++) e.find_slots.push({ x: f.find_x[i], y: f.find_y[i], pearl: f.find_pearl[i] });
    e.pod_slots = [];
    for (let i = 0; i < f.pod_n; i++) e.pod_slots.push({ x: f.pod_x[i], y: f.pod_y[i] });
  }
  level_fit_put(lv, null, 0, 1);
  return lv;
}

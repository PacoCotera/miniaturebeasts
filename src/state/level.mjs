// What the rules read of one baked place: the walk grid and the blocking table, the bush list with its tile map,
// the tiles no Call could ever reach (they are never under the veil), how many tiles can be walked, and the line mask.
// Plain records and typed arrays. store/level.mjs fills it from a baked place; rules/lines.mjs is the one writer of the line mask and of the held set pieces.
import { PLACE_MAX_W, PLACE_MAX_H, FEAT_MAX, FEAT_BUSH, T_ROCK } from '../data/walk.mjs';
import { FIT_MAX, FIT_SETS } from '../data/fit.mjs';

// One fit of a place (docs/layout-fit.md): the set pieces as the level holds them, and the grid's other lists of that fit. Fit 0 is the grid's own.
export function fit_new() {
  return {
    feat_n: 0, feat_kind: new Uint8Array(FEAT_MAX), feat_id: new Uint8Array(FEAT_MAX), feat_x: new Uint8Array(FEAT_MAX), feat_y: new Uint8Array(FEAT_MAX), feat_under: new Uint8Array(FEAT_MAX),
    other: [], find_slots: [], pod_slots: [], strikes: [],
  };
}

// An empty level record for a grid. `ground` gives the shell of a pod lying in the place. The word for the place is data/hold-words.mjs's WORD_LAND_OF_GROUND by that ground.
// The lists in force are feat_* (bush and slab), other (the reference's other set pieces, as the baked grid has them), find_slots, pod_slots and strikes: one writer, level_fit_put.
export function level_new(grid, blocked, ground) {
  const fit = [];
  for (let i = 0; i < FIT_MAX; i++) fit.push(fit_new());
  return {
    grid: grid, blocked: blocked, ground: ground,
    fit: fit, fit_n: 1, fit_by: new Uint8Array(FIT_SETS), fit_now: 0,   // the fits the baker made (store/level.mjs), the set of shut sides -> the fit, and the fit in force
    other: [], find_slots: [], pod_slots: [], strikes: [],
    feat_n: 0, feat_kind: new Uint8Array(FEAT_MAX), feat_id: new Uint8Array(FEAT_MAX), feat_x: new Uint8Array(FEAT_MAX), feat_y: new Uint8Array(FEAT_MAX),
    feat_under: new Uint8Array(FEAT_MAX),   // what lies under a slab (UNDER_*)
    feat_held: new Uint8Array(FEAT_MAX),    // the kind of a piece a line stands over, held out of the lists (feat_kind is 0 for it) until the line draws back
    feat_at: new Uint8Array(PLACE_MAX_W * PLACE_MAX_H),   // the list place + 1 of the bush on a tile, 0 for none
    line: new Uint8Array(PLACE_MAX_W * PLACE_MAX_H),      // 1 on a tile a closed way in's line has turned to rock (the baked grid is never written)
    veilable: new Uint8Array(PLACE_MAX_W * PLACE_MAX_H), walk_n: 0,
  };
}

// The bush on tile (x, y) as its place in the list, or -1. Off the grid is none.
export function level_feat_at(lv, x, y) {
  if (x < 0 || y < 0 || x >= lv.grid.w || y >= lv.grid.h) return -1;
  return lv.feat_at[y * lv.grid.w + x] - 1;
}

// Does tile i of the grid walk? No for a kind that blocks and no for a tile under a line. The one place the rules ask.
export function level_walks(lv, i) {
  return lv.line[i] === 0 && lv.blocked[lv.grid.tiles[i]] === 0 ? 1 : 0;
}

// Does tile (x, y) stop a step on its own: ground that blocks, or a bush.
export function level_solid(lv, x, y) {
  return !level_walks(lv, y * lv.grid.w + x) || level_feat_at(lv, x, y) >= 0 ? 1 : 0;
}

// The kind of tile i as the page has it now: rock under a line, the baked kind elsewhere.
export function level_kind(lv, i) {
  return lv.line[i] === 1 ? T_ROCK : lv.grid.tiles[i];
}

// The writers, for rules/lines.mjs only. A line comes off whole and goes on again.
export function level_line_clear(lv) {
  lv.line.fill(0);
  for (let s = 0; s < lv.feat_n; s++) {
    if (lv.feat_held[s] === 0) continue;
    lv.feat_kind[s] = lv.feat_held[s];
    lv.feat_held[s] = 0;
    if (lv.feat_kind[s] === FEAT_BUSH) lv.feat_at[lv.feat_y[s] * lv.grid.w + lv.feat_x[s]] = s + 1;   // FEAT_BUSH: back in the tile map
  }
}

export function level_line_add(lv, i) {
  lv.line[i] = 1;
}

// A set piece under a line is held out of the lists; a bush leaves the tile map too.
export function level_feat_hold(lv, s) {
  lv.feat_held[s] = lv.feat_kind[s];
  if (lv.feat_kind[s] === FEAT_BUSH) lv.feat_at[lv.feat_y[s] * lv.grid.w + lv.feat_x[s]] = 0;
  lv.feat_kind[s] = 0;
}

// The fit that a set of shut sides (a four-bit number) calls for: 0 is the grid's own lists. A set past the sixteen, or one the place has no fit for, is 0.
export function level_fit_of(lv, sides) {
  if (sides < 0 || sides >= FIT_SETS) return 0;
  const n = lv.fit_by[sides];
  return n < lv.fit_n ? n : 0;
}

// What the place remembers of a set piece is kept by the piece's id (and kind), not by its place in the list: the scratch copy of the old memory, one slot a place in the old list.
const old_id = new Uint8Array(FEAT_MAX);
const old_kind = new Uint8Array(FEAT_MAX);
const old_bare = new Uint8Array(FEAT_MAX);
const old_moved = new Uint8Array(FEAT_MAX);
const old_x = new Uint8Array(FEAT_MAX);
const old_y = new Uint8Array(FEAT_MAX);
const old_left = new Int8Array(FEAT_MAX);

function remember_old(lv, pl) {
  for (let s = 0; s < lv.feat_n; s++) {
    old_id[s] = lv.feat_id[s];
    old_kind[s] = lv.feat_kind[s] === 0 ? lv.feat_held[s] : lv.feat_kind[s];   // a piece held out under a line is the kind it was
    old_bare[s] = pl.bare[s];
    old_moved[s] = pl.slab.moved[s];
    old_x[s] = pl.slab.x[s];
    old_y[s] = pl.slab.y[s];
    old_left[s] = pl.slab.left[s];
  }
}

// The new list's place s takes the memory of the old piece of the same kind and id, or none. `slab_too` is 0 for a record just loaded, whose slabs were saved by the place in the fit's own list already.
function old_place_of(lv, s, old_n) {
  if (s >= lv.feat_n) return -1;
  for (let k = 0; k < old_n; k++) if (old_kind[k] === lv.feat_kind[s] && old_id[k] === lv.feat_id[s]) return k;
  return -1;
}

function slab_carry(pl, s, from) {
  pl.slab.moved[s] = from >= 0 ? old_moved[from] : 0;
  pl.slab.x[s] = from >= 0 ? old_x[from] : 0;
  pl.slab.y[s] = from >= 0 ? old_y[from] : 0;
  pl.slab.left[s] = from >= 0 ? old_left[from] : -1;
}

function carry_over(lv, pl, old_n, slab_too) {
  for (let s = 0; s < FEAT_MAX; s++) {
    const from = old_place_of(lv, s, old_n);
    pl.bare[s] = from >= 0 ? old_bare[from] : 0;
    if (slab_too === 1) slab_carry(pl, s, from);
  }
}

// The new fit's set pieces into the level's lists in force, and the tile map of its bushes.
function lists_fill(lv, e) {
  lv.line.fill(0);
  lv.feat_held.fill(0);
  lv.feat_at.fill(0);
  lv.feat_n = e.feat_n;
  for (let s = 0; s < FEAT_MAX; s++) {
    lv.feat_kind[s] = e.feat_kind[s];
    lv.feat_id[s] = e.feat_id[s];
    lv.feat_x[s] = e.feat_x[s];
    lv.feat_y[s] = e.feat_y[s];
    lv.feat_under[s] = e.feat_under[s];
    if (s < e.feat_n && e.feat_kind[s] === FEAT_BUSH) lv.feat_at[e.feat_y[s] * lv.grid.w + e.feat_x[s]] = s + 1;
  }
}

// THE one writer of the lists in force: fit n of the place (0 the grid's own) comes in force. The line mask and the pieces held under a line are worked out again after (rules/lines.mjs), so they are
// cleared here; the place's memory of its pieces (`pl`: g.place[cell], bushes bare, slabs moved) follows the pieces by id. `from_save` is 1 at load, when the slabs were read already by the place in this fit's own
// list and only the bushes (read by id into the grid's own list) move. A fit already in force is left as it is.
export function level_fit_put(lv, pl, n, from_save) {
  if (n < 0 || n >= lv.fit_n || (n === lv.fit_now && from_save === 0)) return;
  const old_n = lv.feat_n;
  if (pl !== null) remember_old(lv, pl);
  const e = lv.fit[n];
  lists_fill(lv, e);
  lv.other = e.other;
  lv.find_slots = e.find_slots;
  lv.pod_slots = e.pod_slots;
  lv.strikes = e.strikes;
  lv.fit_now = n;
  if (pl !== null) carry_over(lv, pl, old_n, from_save === 1 ? 0 : 1);
}

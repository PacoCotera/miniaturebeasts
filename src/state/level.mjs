// What the rules read of one place: the place's record and the blocking table, the bush list with its tile map, the tiles no Call could
// ever reach (they are never under the veil), how many tiles can be walked, and the line mask. Plain records and typed arrays.
// store/level.mjs fills it from a place record; rules/lines.mjs is the one writer of the line mask and of the held set pieces.
import { PLACE_MAX_W, PLACE_MAX_H, FEAT_MAX, FEAT_BUSH, T_ROCK, T_SCREE, DIR_UP, DIR_DOWN, DIR_DX, DIR_DY } from '../data/walk.mjs';
import { FACE_ROWS, BANK_SITES_MAX, GAP_SITES_MAX } from '../data/round.mjs';
import { GAP_MAX } from '../data/dig-spot.mjs';
import { FIT_SETS } from '../data/fit.mjs';
import { FEAT_STONE, FEAT_MARK } from '../data/pieces.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import { piece_old_keep, piece_old_put } from './pieces.mjs';
import { grid_holds } from './grid.mjs';

const NO_SLOTS = new Uint8Array(0);

// An empty level record for a place. `grid` IS the place's record (store/place.mjs): the rules read its layers and numbers, and it is never
// written (a place's bytes are the file's, and a C pointer into them is const). `ground` gives the shell of a pod lying in the place. The
// word for the place is data/hold-words.mjs's WORD_LAND_OF_GROUND by that ground. The fits are the record's (grid.fit[n]: the set pieces
// as the level holds them, bushes and slabs first, then stones, cups and the cave's, then the strike marks; the find and pod slots), and
// fit_now says which one is in force. The lists in force are feat_* (bush, slab, stone, cup, strike mark and the cave's pieces; feat_ch a
// stone's storm charge, feat_full and feat_hollow a cup's, feat_glass and feat_age a baked mark's, feat_fresh a fresh mark's place in the
// place's list + 1), find_* and pod_*: one writer, level_fit_put (and level_mark_add for a fresh strike mark).
export function level_new(grid, blocked, ground) {
  return {
    grid: grid, blocked: blocked, ground: ground, fit_now: 0,
    // the slots in force: the fit's own arrays, and how many of each
    find_n: 0, find_x: NO_SLOTS, find_y: NO_SLOTS, find_pearl: NO_SLOTS, pod_n: 0, pod_x: NO_SLOTS, pod_y: NO_SLOTS,
    feat_n: 0, feat_kind: new Uint8Array(FEAT_MAX), feat_id: new Uint8Array(FEAT_MAX), feat_x: new Uint8Array(FEAT_MAX),
    feat_y: new Uint8Array(FEAT_MAX),
    feat_under: new Uint8Array(FEAT_MAX),   // what lies under a slab (UNDER_*)
    feat_ch: new Uint8Array(FEAT_MAX), feat_full: new Uint8Array(FEAT_MAX), feat_hollow: new Uint8Array(FEAT_MAX),
    feat_glass: new Uint8Array(FEAT_MAX), feat_age: new Uint8Array(FEAT_MAX),
    // the place in the place's fresh-mark list + 1 of a fresh strike mark, 0 for any other piece
    // (written by level_fit_put and level_mark_add only)
    feat_fresh: new Uint8Array(FEAT_MAX),
    // the kind of a piece a line stands over, held out of the lists (feat_kind is 0 for it) until the line draws back
    feat_held: new Uint8Array(FEAT_MAX),
    feat_at: new Uint8Array(PLACE_MAX_W * PLACE_MAX_H),   // the list place + 1 of the bush on a tile, 0 for none
    // 1 on a tile a closed way in's line has turned to rock (the baked grid is never written)
    line: new Uint8Array(PLACE_MAX_W * PLACE_MAX_H),
    veilable: new Uint8Array(PLACE_MAX_W * PLACE_MAX_H), walk_n: 0,
    // 1 on a tile a decal stands on (the place's decals are its picture's; the rules ask whether a print can lie there)
    decal_on: new Uint8Array(PLACE_MAX_W * PLACE_MAX_H),
    // the ways a Rupar dug through a step face of this place on this expedition (state/dug.mjs is the one writer): the left of each
    // one's two columns and its lip row
    way_n: 0, way_x: new Uint8Array(BANK_SITES_MAX), way_y: new Uint8Array(BANK_SITES_MAX),
    // the bank a Rupar's habit of digging it up began at last (rules/dig.mjs bank_due): its left column and lip row, -1 for none; the
    // page shows the ramp growing there (render/dig.mjs)
    bank_x: -1, bank_y: -1,
    // the open ways up the place's grid has, found once by store/level.mjs: the left of each one's two columns and its lip row
    gap_n: 0, gap_x: new Uint8Array(GAP_SITES_MAX), gap_y: new Uint8Array(GAP_SITES_MAX),
    // the gaps of this place's creatures that keep one (a named Tuikis: rules/sites-rupar.mjs dig_spots_make is the one writer), dgap_n of
    // them in a short list: her place in the creature list, the tile she digs on, and the way she faces there (1 east, -1 west). The
    // tile she faces is where her two rocks stand: nobody walks through it. Made again each action.
    dgap_n: 0, dgap_who: new Uint8Array(GAP_MAX), dgap_x: new Uint8Array(GAP_MAX), dgap_y: new Uint8Array(GAP_MAX),
    dgap_face: new Int8Array(GAP_MAX),
  };
}

// The bush on tile (x, y) as its place in the list, or -1. Off the grid is none.
export function level_feat_at(lv, x, y) {
  if (!grid_holds(lv.grid, x, y)) return -1;
  return lv.feat_at[y * lv.grid.width + x] - 1;
}

// The stone, dew cup, cave piece or (with `marks` 1) strike mark standing on tile (x, y) as its place in the list, or -1. A piece held out
// under a line is not there.
export function level_piece_at(lv, x, y, marks) {
  for (let feature = 0; feature < lv.feat_n; feature++) {
    const k = lv.feat_kind[feature];
    if (k < FEAT_STONE || lv.feat_x[feature] !== x || lv.feat_y[feature] !== y) continue;
    if (k !== FEAT_MARK || marks === 1) return feature;
  }
  return -1;
}

// The dug way whose cut holds tile (x, y): its two columns by the FACE_ROWS rock rows under its lip row. Its place in the list, or -1.
export function level_way_at(lv, x, y) {
  for (let k = 0; k < lv.way_n; k++) {
    if ((x === lv.way_x[k] || x === lv.way_x[k] + 1) && y > lv.way_y[k] && y <= lv.way_y[k] + FACE_ROWS) return k;
  }
  return -1;
}

// Do the two rocks of a gap stand on tile (x, y), the tile a creature at her spot faces?
function level_gap_at(lv, x, y) {
  for (let k = 0; k < lv.dgap_n; k++) if (lv.dgap_y[k] === y && lv.dgap_x[k] + lv.dgap_face[k] === x) return 1;
  return 0;
}

// Does tile i of the grid walk? No for a kind that blocks, for a tile under a line and for one a gap's rocks stand on; a dug rock tile
// walks as the ground at its foot. The one place the rules ask.
export function level_walks(lv, i) {
  if (lv.line[i] !== 0) return 0;
  if (lv.dgap_n > 0 && level_gap_at(lv, i % lv.grid.width, (i / lv.grid.width) | 0) === 1) return 0;
  if (lv.blocked[lv.grid.tiles[i]] === 0) return 1;
  return lv.way_n > 0 && level_way_at(lv, i % lv.grid.width, (i / lv.grid.width) | 0) >= 0 ? 1 : 0;
}

// Is tile i reached from the ways in: the baked reach, and the cut of a dug way (the bake knows nothing of it).
export function level_reached(lv, i) {
  return lv.grid.reach[i] !== 0 || (lv.way_n > 0 && level_way_at(lv, i % lv.grid.width, (i / lv.grid.width) | 0) >= 0) ? 1 : 0;
}

// Does the step from (x, y) toward `dir` cross a dug way: the lip's way down, the first face row's way up?
function rim_dug(lv, x, y, dir) {
  for (let k = 0; k < lv.way_n; k++) {
    if (x !== lv.way_x[k] && x !== lv.way_x[k] + 1) continue;
    if ((dir === DIR_DOWN && y === lv.way_y[k]) || (dir === DIR_UP && y === lv.way_y[k] + 1)) return true;
  }
  return false;
}

// Is (x, y) a tile of the place that is scree?
export function rim_scree(lv, x, y) {
  return grid_holds(lv.grid, x, y) && level_kind(lv, y * lv.grid.width + x) === T_SCREE;
}

// The rim line a step from (x, y) toward `dir` crosses (the grid's bit), 0 for the lip's way down and the first face row's way up at a
// dug way, and 0 where the tile he leaves or the tile he steps to is scree (the scree is the way over: the walk's own rules, soft ground,
// decide who may stand on it). The one place the rules ask.
export function level_rim(lv, x, y, dir) {
  const bit = (lv.grid.rim[y * lv.grid.width + x] >> dir) & 1;
  if (bit === 0 || rim_scree(lv, x, y) || rim_scree(lv, x + DIR_DX[dir], y + DIR_DY[dir])) return 0;
  return lv.way_n > 0 && rim_dug(lv, x, y, dir) ? 0 : bit;
}

// Does tile (x, y) stop a step on its own: ground that blocks, or a bush.
export function level_solid(lv, x, y) {
  return !level_walks(lv, y * lv.grid.width + x) || level_feat_at(lv, x, y) >= 0 ? 1 : 0;
}

// Is tile i sheltered from strikes (the reference's sheltered(): a cave, or the baked shelter mask: an overhang)? Trees are not. The
// mask is the baked grid's, read as `press` is; a fit of the place changes the set pieces and their lists, never the grid's bytes, so
// it does not change the mask.
export function level_sheltered(lv, i) {
  return lv.ground === GROUND_CAVE || lv.grid.shelter[i] !== 0 ? 1 : 0;
}

// The kind of tile i as the page has it now: rock under a line, the ground at the foot for a dug rock tile, the baked kind elsewhere.
export function level_kind(lv, i) {
  if (lv.line[i] === 1) return T_ROCK;
  const way = lv.way_n > 0 ? level_way_at(lv, i % lv.grid.width, (i / lv.grid.width) | 0) : -1;
  return way < 0 ? lv.grid.tiles[i] : lv.grid.tiles[(lv.way_y[way] + FACE_ROWS + 1) * lv.grid.width + (i % lv.grid.width)];
}

// The writers, for rules/lines.mjs only. A line comes off whole and goes on again.
export function level_line_clear(lv) {
  lv.line.fill(0);
  for (let feature = 0; feature < lv.feat_n; feature++) {
    if (lv.feat_held[feature] === 0) continue;
    lv.feat_kind[feature] = lv.feat_held[feature];
    lv.feat_held[feature] = 0;
    // FEAT_BUSH: back in the tile map
    if (lv.feat_kind[feature] === FEAT_BUSH) lv.feat_at[lv.feat_y[feature] * lv.grid.width + lv.feat_x[feature]] = feature + 1;
  }
}

export function level_line_add(lv, i) {
  lv.line[i] = 1;
}

// A set piece under a line is held out of the lists; a bush leaves the tile map too.
export function level_feat_hold(lv, feature) {
  lv.feat_held[feature] = lv.feat_kind[feature];
  if (lv.feat_kind[feature] === FEAT_BUSH) lv.feat_at[lv.feat_y[feature] * lv.grid.width + lv.feat_x[feature]] = 0;
  lv.feat_kind[feature] = 0;
}

// The fit that a set of shut sides (a four-bit number) calls for: 0 is the grid's own lists. A set past the sixteen, or one the place
// has no fit for, is 0.
export function level_fit_of(lv, sides) {
  if (sides < 0 || sides >= FIT_SETS) return 0;
  const count = lv.grid.fit_by[sides];
  return count < lv.grid.fit_n ? count : 0;
}

// What the place remembers of a set piece is kept by the piece's id (and kind), not by its place in the list: the
// scratch copy of the old memory, one slot a place in the old list. What it remembers of its stones, cups and
// marks is in state/pieces.mjs (piece_old_keep, piece_old_put).
const old_id = new Uint8Array(FEAT_MAX);
const old_kind = new Uint8Array(FEAT_MAX);
const old_fresh = new Uint8Array(FEAT_MAX);
const old_bare = new Uint8Array(FEAT_MAX);
const old_moved = new Uint8Array(FEAT_MAX);
const old_x = new Uint8Array(FEAT_MAX);
const old_y = new Uint8Array(FEAT_MAX);
const old_left = new Int8Array(FEAT_MAX);

function remember_old(lv, pl) {
  for (let feature = 0; feature < lv.feat_n; feature++) {
    old_id[feature] = lv.feat_id[feature];
    // a piece held out under a line is the kind it was
    old_kind[feature] = lv.feat_kind[feature] === 0 ? lv.feat_held[feature] : lv.feat_kind[feature];
    old_fresh[feature] = lv.feat_fresh[feature];
    old_bare[feature] = pl.bare[feature];
    old_moved[feature] = pl.slab.moved[feature];
    old_x[feature] = pl.slab.x[feature];
    old_y[feature] = pl.slab.y[feature];
    old_left[feature] = pl.slab.left[feature];
  }
  piece_old_keep(pl.piece);
}

// The new list's place `feature` takes the memory of the old piece of the same kind and id (a fresh mark is told from a baked one of the
// same number by its fresh place), or none.
function old_place_of(lv, feature, old_n) {
  if (feature >= lv.feat_n) return -1;
  for (let k = 0; k < old_n; k++)
    if (old_kind[k] === lv.feat_kind[feature] && old_id[k] === lv.feat_id[feature] && old_fresh[k] === lv.feat_fresh[feature]) return k;
  return -1;
}

// The slab at `feature` takes the old one's memory (at `from`, -1 for none: it starts again).
function slab_carry(pl, feature, from) {
  pl.slab.moved[feature] = from >= 0 ? old_moved[from] : 0;
  pl.slab.x[feature] = from >= 0 ? old_x[from] : 0;
  pl.slab.y[feature] = from >= 0 ? old_y[from] : 0;
  pl.slab.left[feature] = from >= 0 ? old_left[from] : -1;
}

// `slab_too` is 0 for a record just loaded, whose slabs were saved by the place in the fit's own list already.
function carry_over(lv, pl, old_n, slab_too) {
  for (let feature = 0; feature < FEAT_MAX; feature++) {
    const from = old_place_of(lv, feature, old_n);
    pl.bare[feature] = from >= 0 ? old_bare[from] : 0;
    piece_old_put(pl.piece, feature, from);
    if (slab_too === 1) slab_carry(pl, feature, from);
  }
}

// The first n of a fit's list into the level's list `to`, the rest of `to` zeroed: a fit's list is as long as
// its count, the level's is FEAT_MAX.
function list_copy(to, from, count) {
  to.set(from.subarray(0, count));
  to.fill(0, count);
}

// The new fit's set pieces (its feat_n of them: a list's length is its count) into the level's lists in force, the rest of the lists
// zeroed, and the tile map of its bushes.
function lists_fill(lv, fit) {
  lv.line.fill(0);
  lv.feat_held.fill(0);
  lv.feat_at.fill(0);
  lv.feat_n = fit.feat_n;
  list_copy(lv.feat_kind, fit.feat_kind, fit.feat_n);
  list_copy(lv.feat_id, fit.feat_id, fit.feat_n);
  list_copy(lv.feat_x, fit.feat_x, fit.feat_n);
  list_copy(lv.feat_y, fit.feat_y, fit.feat_n);
  list_copy(lv.feat_under, fit.feat_under, fit.feat_n);
  list_copy(lv.feat_ch, fit.feat_ch, fit.feat_n);
  list_copy(lv.feat_full, fit.feat_full, fit.feat_n);
  list_copy(lv.feat_hollow, fit.feat_hollow, fit.feat_n);
  list_copy(lv.feat_glass, fit.feat_glass, fit.feat_n);
  list_copy(lv.feat_age, fit.feat_age, fit.feat_n);
  lv.feat_fresh.fill(0);
  for (let feature = 0; feature < fit.feat_n; feature++) {
    if (fit.feat_kind[feature] === FEAT_BUSH) lv.feat_at[fit.feat_y[feature] * lv.grid.width + fit.feat_x[feature]] = feature + 1;
  }
}

// A fresh strike mark (the place's fresh list's place `at`) joins the lists in force at its tile, after the pieces that stand there.
// Returns its place in the list, or -1 when the list is full.
export function level_mark_add(lv, at, x, y) {
  if (lv.feat_n >= FEAT_MAX) return -1;
  const feature = lv.feat_n;
  lv.feat_kind[feature] = FEAT_MARK;
  lv.feat_id[feature] = at;
  lv.feat_x[feature] = x;
  lv.feat_y[feature] = y;
  lv.feat_under[feature] = 0;
  lv.feat_ch[feature] = 0;
  lv.feat_full[feature] = 0;
  lv.feat_hollow[feature] = 0;
  lv.feat_glass[feature] = 0;
  lv.feat_age[feature] = 0;
  lv.feat_fresh[feature] = at + 1;
  lv.feat_n += 1;
  return feature;
}

// The place's fresh marks (what the place kept, `pl.piece`) join the new list.
function fresh_marks_fill(lv, pl) {
  const place = pl.piece;
  for (let i = 0; i < place.fresh_n; i++) level_mark_add(lv, i, place.fresh_x[i], place.fresh_y[i]);
}

// THE one writer of the lists in force: fit n of the place (0 the grid's own) comes in force. The line mask and the pieces held under a
// line are worked out again after (rules/lines.mjs), so they are cleared here; the place's memory of its pieces (`pl`: g.place[cell],
// bushes bare, slabs moved, stones, cups and marks) follows the pieces by id. `from_save` is 1 at load, when the slabs were read already by
// the place in this fit's own list and only the bushes and the other pieces (read by id into the grid's own list) move. A fit already in
// force is left as it is.
export function level_fit_put(lv, pl, count, from_save) {
  if (count < 0 || count >= lv.grid.fit_n || (count === lv.fit_now && from_save === 0)) return;
  const old_n = lv.feat_n;
  if (pl !== null) remember_old(lv, pl);
  const fit = lv.grid.fit[count];
  lists_fill(lv, fit);
  if (pl !== null) fresh_marks_fill(lv, pl);
  lv.find_n = fit.find_n;
  lv.find_x = fit.find_x;
  lv.find_y = fit.find_y;
  lv.find_pearl = fit.find_pearl;
  lv.pod_n = fit.pod_n;
  lv.pod_x = fit.pod_x;
  lv.pod_y = fit.pod_y;
  lv.fit_now = count;
  if (pl !== null) carry_over(lv, pl, old_n, from_save === 1 ? 0 : 1);
}


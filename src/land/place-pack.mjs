// A place packed: the baker's records of one place (the `place` and `grid` of a place file, with its cell and seed) made into the bytes of
// a place record (docs/place-format-2.md). This is the one place where the baked words become codes: a piece's kind letter, a slab's
// `under`, an opening's side, the ground's name, an id such as b3, a find slot's first kind. It never clips a number and never skips a
// piece: what the format has no room for is refused with a code and the name of the field (docs/place-format-2.md, 'What the writer refuses').
import {
  PLACE_MAGIC, PLACE_FORMAT, PLACE_W, PLACE_H, PLACE_FIT_MAX, PLACE_BY_N, PLACE_HEADER, PLACE_AT_FORMAT, PLACE_AT_CELL, PLACE_AT_SEED,
  PLACE_AT_BYTES, PLACE_AT_W, PLACE_AT_H, PLACE_AT_APRON, PLACE_AT_LAYER_N, PLACE_AT_GROUND, PLACE_AT_SPAWN_X, PLACE_AT_SPAWN_Y,
  PLACE_AT_FIT_N, PLACE_AT_COMP_SIDE, PLACE_AT_DECAL_N, PLACE_AT_PROP_N, PLACE_AT_CROWN_N, PLACE_AT_OPEN_N, PLACE_AT_FIT_BY,
  PLACE_START_GRID, PLACE_START_GROUND, PLACE_START_DECAL, PLACE_START_PROP, PLACE_START_CROWN, PLACE_START_OPEN, PLACE_START_FIT,
  PLACE_SIDES, PLACE_GRID_LAYERS, PLACE_DECAL_BYTES, PLACE_PROP_BYTES, PLACE_CROWN_BYTES, PLACE_OPEN_BYTES, PLACE_FIT_ENTRY,
  PLACE_FIT_KIND, PLACE_FIT_ID, PLACE_FIT_X, PLACE_FIT_Y, PLACE_FIT_UNDER, PLACE_FIT_CH, PLACE_FIT_FULL, PLACE_FIT_HOLLOW,
  PLACE_FIT_GLASS, PLACE_FIT_AGE, PLACE_FIT_FIND_X, PLACE_FIT_FIND_Y, PLACE_FIT_FIND_PEARL, PLACE_FIT_POD_X, PLACE_FIT_POD_Y,
  PLACE_FIT_ARRAYS, PLACE_FIT_FEAT_ARRAYS, PLACE_FIT_FIND_ARRAYS,
} from '../data/place-file.mjs';
import { APRON, FEAT_BUSH, FEAT_MAX } from '../data/walk.mjs';
import {
  FEAT_SLAB, UNDER_NONE, UNDER_POD, UNDER_MAT, UNDER_FIND, GROUND_MEADOW, GROUND_POND, GROUND_ROCK, GROUND_WOOD, GROUND_CAVE,
} from '../data/hold.mjs';
import { FEAT_STONE, FEAT_CUP, FEAT_MARK, FEAT_CAVE } from '../data/pieces.mjs';

export const PLACE_PACK_OK = 0;
export const PLACE_PACK_ERR_SHAPE = 1;   // w, h or the apron are not the format's, or a list or layer is missing or not the length it needs
export const PLACE_PACK_ERR_COUNT = 2;   // a count does not fit its field, or a fit has more than FEAT_MAX pieces
export const PLACE_PACK_ERR_RANGE = 3;   // a number does not fit its width
export const PLACE_PACK_ERR_WORD = 4;    // a kind letter, an under, a side or an id the format has no code for
export const PLACE_PACK_ERR_KEY = 5;     // a piece has a key the format has no field for

const BYTE_MAX = 255;
const U16_MAX = 65535;
const U32_MAX = 4294967295;
const I16_MIN = -32768;
const I16_MAX = 32767;
const POD_ARRAYS = PLACE_FIT_ARRAYS - PLACE_FIT_FEAT_ARRAYS - PLACE_FIT_FIND_ARRAYS;
const GRID_N = PLACE_W * PLACE_H;
const GROUND_M = (PLACE_W + 2 * APRON + 1) * (PLACE_H + 2 * APRON + 1);   // grid points of the ground a layer holds
// Every count at the largest its field holds: the buffer is made once at this length (the Station's memory, not the Companion's).
const FIT_WORST = PLACE_FIT_ENTRY + (PLACE_FIT_FEAT_ARRAYS * FEAT_MAX + (PLACE_FIT_FIND_ARRAYS + POD_ARRAYS) * BYTE_MAX);
const WORST = PLACE_HEADER + GRID_N * PLACE_GRID_LAYERS + BYTE_MAX * GROUND_M * 2 + U16_MAX * (PLACE_DECAL_BYTES + PLACE_PROP_BYTES + PLACE_CROWN_BYTES)
  + BYTE_MAX * PLACE_OPEN_BYTES + PLACE_FIT_MAX * FIT_WORST + 32;   // 32: the padding of the eight sections

// The keys of the baked grid's nine layers, in the order of the format.
const GRID_KEY = ['tiles', 'reach', 'clear', 'shelter', 'press', 'steep', 'rimSteps', 'compId', 'raised'];
// A baked side's letter: its code is its place here, which is the order of PLACE_SIDE_*.
const SIDE_KEY = ['N', 'S', 'W', 'E'];

// The record a place is packed in, made once: the buffer, and what a pass keeps (counts, where each section starts, the fit being laid).
export function placepack_new() {
  return {
    out: new Uint8Array(WORST), size: 0, field: '',
    layer_n: 0, decal_n: 0, prop_n: 0, crown_n: 0, open_n: 0, fit_n: 0, fits_bytes: 0,
    at_grid: 0, at_ground: 0, at_decal: 0, at_prop: 0, at_crown: 0, at_open: 0, at_fit: 0,
    fit: 0, fit_at: 0, feat_n: 0, find_n: 0, pod_n: 0, list: '', laid: 0,
  };
}

function fail(p, code, field) {
  p.field = field;
  return code;
}

function pad4(n) {
  return (n + 3) & ~3;
}

function byte_ok(v) {
  return Number.isInteger(v) && v >= 0 && v <= BYTE_MAX;
}

function i16_ok(v) {
  return Number.isInteger(v) && v >= I16_MIN && v <= I16_MAX;
}

function u16_ok(v) {
  return Number.isInteger(v) && v >= 0 && v <= U16_MAX;
}

function put(out, at, bytes, value) {
  for (let i = 0; i < bytes; i++) out[at + i] = (value >>> (8 * i)) & 0xff;
}

// ---- the baker's words, as codes

// The kind of a baked piece's letter: b a bush, s a slab, k a stone, u a dew cup, g, d and n the cave's. 0 for a letter nobody knows.
function kind_of(letter) {
  switch (letter) {
    case 'b': return FEAT_BUSH;
    case 's': return FEAT_SLAB;
    case 'k': return FEAT_STONE;
    case 'u': return FEAT_CUP;
    case 'g': case 'd': case 'n': return FEAT_CAVE;
    default: return 0;
  }
}

// The ground a pod's shell has: the code of grid.name when it is pond, rock, wood or cave, and meadow for any other word (meadow itself, an
// empty name, a landmark's name such as "Reed Bank"). That is the rule store/level.mjs applies today (its GROUND_OF), copied as it stands.
function ground_of(name) {
  switch (name) {
    case 'pond': return GROUND_POND;
    case 'rock': return GROUND_ROCK;
    case 'wood': return GROUND_WOOD;
    case 'cave': return GROUND_CAVE;
    default: return GROUND_MEADOW;
  }
}

// The under of a slab: none for a slab with no `under`, else the code of its word; -1 for a word with no code.
function under_of(word) {
  if (word === undefined) return UNDER_NONE;
  if (word === 'pod') return UNDER_POD;
  if (word === 'mat') return UNDER_MAT;
  return word === 'find' ? UNDER_FIND : -1;
}

// The number of an id: b3 is 3; the cave's `g` and `d` have none and are 0.
function id_number(id) {
  return Number(id.slice(1)) || 0;
}

// Does the format have a field for this key of a piece of this kind? Every kind has id, kind, x and y; the rest belongs to one kind.
function key_has_field(kind, key) {
  if (key === 'id' || key === 'kind' || key === 'x' || key === 'y') return 1;
  if (kind === FEAT_SLAB) return key === 'under' ? 1 : 0;
  if (kind === FEAT_STONE) return key === 'ch' ? 1 : 0;
  if (kind === FEAT_CUP) return key === 'full' || key === 'hollow' ? 1 : 0;
  if (kind === FEAT_MARK) return key === 'age' || key === 'glass' ? 1 : 0;
  return 0;
}

// The first key of the piece with no field, or '' when there is none. A bush with a `tree`, say, is refused here.
function key_unknown(kind, piece) {
  for (const key in piece) if (key_has_field(kind, key) === 0) return key;
  return '';
}

// ---- the plan: what the place needs, checked before a byte is written

function shape_check(p, place, grid, cell, seed) {
  if (!place || !grid) return fail(p, PLACE_PACK_ERR_SHAPE, 'place or grid');
  if (grid.w !== PLACE_W) return fail(p, PLACE_PACK_ERR_SHAPE, 'grid.w');
  if (grid.h !== PLACE_H) return fail(p, PLACE_PACK_ERR_SHAPE, 'grid.h');
  if (place.w !== PLACE_W + 2 * APRON) return fail(p, PLACE_PACK_ERR_SHAPE, 'place.w');
  if (place.h !== PLACE_H + 2 * APRON) return fail(p, PLACE_PACK_ERR_SHAPE, 'place.h');
  if (!u16_ok(cell)) return fail(p, PLACE_PACK_ERR_RANGE, 'cell');
  if (!Number.isInteger(seed) || seed < 0 || seed > U32_MAX) return fail(p, PLACE_PACK_ERR_RANGE, 'seed');
  if (!grid.fits || !grid.fits.by || !Array.isArray(grid.fits.list)) return fail(p, PLACE_PACK_ERR_SHAPE, 'grid.fits');
  return PLACE_PACK_OK;
}

// Is it a list whose every entry is a record?
function list_ok(list) {
  if (!Array.isArray(list)) return 0;
  for (let i = 0; i < list.length; i++) if (typeof list[i] !== 'object' || list[i] === null) return 0;
  return 1;
}

// The counts of the place's lists, and that each fits its field.
function counts_check(p, place, grid) {
  if (!list_ok(place.ground) || !list_ok(place.decals) || !list_ok(place.props) || !list_ok(place.canopy) || !list_ok(grid.openings)) {
    return fail(p, PLACE_PACK_ERR_SHAPE, 'a list of the place');
  }
  p.layer_n = place.ground.length;
  p.decal_n = place.decals.length;
  p.prop_n = place.props.length;
  p.crown_n = place.canopy.length;
  p.open_n = grid.openings.length;
  p.fit_n = 1 + grid.fits.list.length;
  if (p.layer_n > BYTE_MAX) return fail(p, PLACE_PACK_ERR_COUNT, 'place.ground');
  if (!u16_ok(p.decal_n)) return fail(p, PLACE_PACK_ERR_COUNT, 'place.decals');
  if (!u16_ok(p.prop_n)) return fail(p, PLACE_PACK_ERR_COUNT, 'place.props');
  if (!u16_ok(p.crown_n)) return fail(p, PLACE_PACK_ERR_COUNT, 'place.canopy');
  if (p.open_n > BYTE_MAX) return fail(p, PLACE_PACK_ERR_COUNT, 'grid.openings');
  if (p.fit_n > PLACE_FIT_MAX) return fail(p, PLACE_PACK_ERR_COUNT, 'grid.fits.list');
  return PLACE_PACK_OK;
}

// The fit n's lists: the grid's own for 0, else grid.fits.list[n - 1]; the two have the same four keys.
function fit_of(grid, n) {
  return n === 0 ? grid : grid.fits.list[n - 1];
}

// One fit's counts: its pieces (the set pieces and the strike marks together) are at most FEAT_MAX, its slots at most a byte each.
function fit_check(p, f) {
  if (!f || !list_ok(f.feats) || !list_ok(f.strikes) || !list_ok(f.findSlots) || !list_ok(f.podSlots)) return fail(p, PLACE_PACK_ERR_SHAPE, 'fit ' + p.fit);
  if (f.feats.length + f.strikes.length > FEAT_MAX) return fail(p, PLACE_PACK_ERR_COUNT, 'fit ' + p.fit + ' feats');
  if (f.findSlots.length > BYTE_MAX) return fail(p, PLACE_PACK_ERR_COUNT, 'fit ' + p.fit + ' findSlots');
  if (f.podSlots.length > BYTE_MAX) return fail(p, PLACE_PACK_ERR_COUNT, 'fit ' + p.fit + ' podSlots');
  return PLACE_PACK_OK;
}

// The bytes of a fit's lists.
function fit_bytes(f) {
  return PLACE_FIT_FEAT_ARRAYS * (f.feats.length + f.strikes.length) + PLACE_FIT_FIND_ARRAYS * f.findSlots.length + POD_ARRAYS * f.podSlots.length;
}

// Every fit's counts checked and its bytes added up into p.fits_bytes.
function fits_check(p, grid) {
  p.fits_bytes = 0;
  for (let n = 0; n < p.fit_n; n++) {
    p.fit = n;
    const code = fit_check(p, fit_of(grid, n));
    if (code !== PLACE_PACK_OK) return code;
    p.fits_bytes += fit_bytes(fit_of(grid, n));
  }
  return PLACE_PACK_OK;
}

// Where each section starts, and the record's length, from the counts.
function sections_plan(p) {
  p.at_grid = PLACE_HEADER;
  p.at_ground = p.at_grid + pad4(GRID_N * PLACE_GRID_LAYERS);
  p.at_decal = p.at_ground + pad4(p.layer_n * GROUND_M * 2);
  p.at_prop = p.at_decal + pad4(p.decal_n * PLACE_DECAL_BYTES);
  p.at_crown = p.at_prop + pad4(p.prop_n * PLACE_PROP_BYTES);
  p.at_open = p.at_crown + pad4(p.crown_n * PLACE_CROWN_BYTES);
  p.at_fit = p.at_open + pad4(p.open_n * PLACE_OPEN_BYTES);
  p.size = p.at_fit + pad4(PLACE_FIT_ENTRY * p.fit_n + p.fits_bytes);
}

function plan(p, place, grid, cell, seed) {
  let code = shape_check(p, place, grid, cell, seed);
  if (code === PLACE_PACK_OK) code = counts_check(p, place, grid);
  if (code === PLACE_PACK_OK) code = fits_check(p, grid);
  if (code === PLACE_PACK_OK) sections_plan(p);
  return code;
}

// ---- the header

// The spawn point and the ground of a pod's shell.
function spawn_write(p, grid) {
  if (!grid.spawnPt || !byte_ok(grid.spawnPt.x)) return fail(p, PLACE_PACK_ERR_RANGE, 'grid.spawnPt.x');
  if (!byte_ok(grid.spawnPt.y)) return fail(p, PLACE_PACK_ERR_RANGE, 'grid.spawnPt.y');
  p.out[PLACE_AT_SPAWN_X] = grid.spawnPt.x;
  p.out[PLACE_AT_SPAWN_Y] = grid.spawnPt.y;
  p.out[PLACE_AT_GROUND] = ground_of(grid.name);
  return PLACE_PACK_OK;
}

// The ground a way in by each side leads to: the side's own, and the main ground where the baker names none (as store/baked.mjs reads it).
function comp_side_write(p, grid) {
  for (let side = 0; side < PLACE_SIDES; side++) {
    const comp = grid.compOfSide ? (grid.compOfSide[SIDE_KEY[side]] ?? grid.mainComp) : undefined;
    if (!byte_ok(comp)) return fail(p, PLACE_PACK_ERR_RANGE, 'grid.compOfSide.' + SIDE_KEY[side]);
    p.out[PLACE_AT_COMP_SIDE + side] = comp;
  }
  return PLACE_PACK_OK;
}

// The fit of each set of shut sides.
function fit_by_write(p, grid) {
  if (grid.fits.by.length !== PLACE_BY_N) return fail(p, PLACE_PACK_ERR_SHAPE, 'grid.fits.by');
  for (let i = 0; i < PLACE_BY_N; i++) {
    const v = grid.fits.by[i];
    if (!byte_ok(v) || v >= p.fit_n) return fail(p, PLACE_PACK_ERR_RANGE, 'grid.fits.by[' + i + ']');
    p.out[PLACE_AT_FIT_BY + i] = v;
  }
  return PLACE_PACK_OK;
}

function header_write(p, grid, cell, seed) {
  const out = p.out;
  out.set(PLACE_MAGIC, 0);
  put(out, PLACE_AT_FORMAT, 2, PLACE_FORMAT);
  put(out, PLACE_AT_CELL, 2, cell);
  put(out, PLACE_AT_SEED, 4, seed);
  put(out, PLACE_AT_BYTES, 4, p.size);
  out[PLACE_AT_W] = PLACE_W;
  out[PLACE_AT_H] = PLACE_H;
  out[PLACE_AT_APRON] = APRON;
  out[PLACE_AT_LAYER_N] = p.layer_n;
  out[PLACE_AT_FIT_N] = p.fit_n;
  put(out, PLACE_AT_DECAL_N, 2, p.decal_n);
  put(out, PLACE_AT_PROP_N, 2, p.prop_n);
  put(out, PLACE_AT_CROWN_N, 2, p.crown_n);
  out[PLACE_AT_OPEN_N] = p.open_n;
  put(out, PLACE_START_GRID, 4, p.at_grid);
  put(out, PLACE_START_GROUND, 4, p.at_ground);
  put(out, PLACE_START_DECAL, 4, p.at_decal);
  put(out, PLACE_START_PROP, 4, p.at_prop);
  put(out, PLACE_START_CROWN, 4, p.at_crown);
  put(out, PLACE_START_OPEN, 4, p.at_open);
  put(out, PLACE_START_FIT, 4, p.at_fit);
  let code = spawn_write(p, grid);
  if (code === PLACE_PACK_OK) code = comp_side_write(p, grid);
  if (code === PLACE_PACK_OK) code = fit_by_write(p, grid);
  return code;
}

// ---- the grid and the ground

function grid_write(p, grid) {
  for (let k = 0; k < PLACE_GRID_LAYERS; k++) {
    const layer = grid[GRID_KEY[k]];
    if (!layer || layer.length !== GRID_N) return fail(p, PLACE_PACK_ERR_SHAPE, 'grid.' + GRID_KEY[k]);
    for (let i = 0; i < GRID_N; i++) {
      if (!byte_ok(layer[i])) return fail(p, PLACE_PACK_ERR_RANGE, 'grid.' + GRID_KEY[k] + '[' + i + ']');
      p.out[p.at_grid + k * GRID_N + i] = layer[i];
    }
  }
  return PLACE_PACK_OK;
}

// Each layer's tile numbers, two bytes each, row by row; 65535 is no tile.
function ground_write(p, place) {
  for (let l = 0; l < p.layer_n; l++) {
    const tiles = place.ground[l].tiles;
    if (!tiles || tiles.length !== GROUND_M) return fail(p, PLACE_PACK_ERR_SHAPE, 'place.ground[' + l + '].tiles');
    for (let i = 0; i < GROUND_M; i++) {
      if (!u16_ok(tiles[i])) return fail(p, PLACE_PACK_ERR_RANGE, 'place.ground[' + l + '].tiles[' + i + ']');
      put(p.out, p.at_ground + (l * GROUND_M + i) * 2, 2, tiles[i]);
    }
  }
  return PLACE_PACK_OK;
}

// ---- the lists of the drawn place and the openings, a field at a time

// x then y of each entry, two bytes each, signed, from `at`.
function xy_write(p, name, list, at) {
  const n = list.length;
  for (let i = 0; i < n; i++) {
    if (!i16_ok(list[i].x)) return fail(p, PLACE_PACK_ERR_RANGE, name + '[' + i + '].x');
    if (!i16_ok(list[i].y)) return fail(p, PLACE_PACK_ERR_RANGE, name + '[' + i + '].y');
    put(p.out, at + i * 2, 2, list[i].x);
    put(p.out, at + n * 2 + i * 2, 2, list[i].y);
  }
  return PLACE_PACK_OK;
}

// The sprite's number of each entry, one byte each, from `at`.
function kind_write(p, name, list, at) {
  for (let i = 0; i < list.length; i++) {
    if (!byte_ok(list[i].kind)) return fail(p, PLACE_PACK_ERR_RANGE, name + '[' + i + '].kind');
    p.out[at + i] = list[i].kind;
  }
  return PLACE_PACK_OK;
}

// A decal or a crown: x, y, kind.
function xyk_write(p, name, list, at) {
  const code = xy_write(p, name, list, at);
  return code === PLACE_PACK_OK ? kind_write(p, name, list, at + list.length * 4) : code;
}

// A prop: x, y, sort (today's sortY), kind.
function props_write(p, place) {
  const list = place.props;
  const code = xy_write(p, 'place.props', list, p.at_prop);
  if (code !== PLACE_PACK_OK) return code;
  for (let i = 0; i < list.length; i++) {
    if (!i16_ok(list[i].sortY)) return fail(p, PLACE_PACK_ERR_RANGE, 'place.props[' + i + '].sortY');
    put(p.out, p.at_prop + list.length * 4 + i * 2, 2, list[i].sortY);
  }
  return kind_write(p, 'place.props', list, p.at_prop + list.length * 6);
}

// The openings: all the sides, then all the froms, then all the tos.
function open_write(p, grid) {
  const list = grid.openings;
  for (let i = 0; i < list.length; i++) {
    const side = SIDE_KEY.indexOf(list[i].side);
    if (side < 0) return fail(p, PLACE_PACK_ERR_WORD, 'grid.openings[' + i + '].side');
    if (!byte_ok(list[i].from)) return fail(p, PLACE_PACK_ERR_RANGE, 'grid.openings[' + i + '].from');
    if (!byte_ok(list[i].to)) return fail(p, PLACE_PACK_ERR_RANGE, 'grid.openings[' + i + '].to');
    p.out[p.at_open + i] = side;
    p.out[p.at_open + list.length + i] = list[i].from;
    p.out[p.at_open + list.length * 2 + i] = list[i].to;
  }
  return PLACE_PACK_OK;
}

function lists_write(p, place, grid) {
  let code = xyk_write(p, 'place.decals', place.decals, p.at_decal);
  if (code === PLACE_PACK_OK) code = props_write(p, place);
  if (code === PLACE_PACK_OK) code = xyk_write(p, 'place.canopy', place.canopy, p.at_crown);
  if (code === PLACE_PACK_OK) code = open_write(p, grid);
  return code;
}

// ---- the fits

// One byte of the fit being laid: array a (a PLACE_FIT_ index of the ten set-piece arrays), piece n.
function feat_set(p, a, n, v) {
  p.out[p.fit_at + a * p.feat_n + n] = v;
}

function feat_name(p, i, key) {
  return 'fit ' + p.fit + ' ' + p.list + '[' + i + '].' + key;
}

// What every piece has: its kind, its id and its place. The piece's own list is p.list.
function piece_head(p, e, i, n, kind) {
  const bad = key_unknown(kind, e);
  if (bad !== '') return fail(p, PLACE_PACK_ERR_KEY, feat_name(p, i, bad));
  if (typeof e.id !== 'string') return fail(p, PLACE_PACK_ERR_WORD, feat_name(p, i, 'id'));
  if (!byte_ok(id_number(e.id))) return fail(p, PLACE_PACK_ERR_RANGE, feat_name(p, i, 'id'));
  if (!byte_ok(e.x)) return fail(p, PLACE_PACK_ERR_RANGE, feat_name(p, i, 'x'));
  if (!byte_ok(e.y)) return fail(p, PLACE_PACK_ERR_RANGE, feat_name(p, i, 'y'));
  feat_set(p, PLACE_FIT_KIND, n, kind);
  feat_set(p, PLACE_FIT_ID, n, id_number(e.id));
  feat_set(p, PLACE_FIT_X, n, e.x);
  feat_set(p, PLACE_FIT_Y, n, e.y);
  return PLACE_PACK_OK;
}

// What belongs to one kind: a slab's under, a stone's charge, a cup's full and hollow (a baked cup may have no `hollow`).
function piece_own(p, e, i, n, kind) {
  if (kind === FEAT_SLAB) {
    if (under_of(e.under) < 0) return fail(p, PLACE_PACK_ERR_WORD, feat_name(p, i, 'under'));
    feat_set(p, PLACE_FIT_UNDER, n, under_of(e.under));
  } else if (kind === FEAT_STONE) {
    if (!byte_ok(e.ch || 0)) return fail(p, PLACE_PACK_ERR_RANGE, feat_name(p, i, 'ch'));
    feat_set(p, PLACE_FIT_CH, n, e.ch || 0);
  } else if (kind === FEAT_CUP) {
    feat_set(p, PLACE_FIT_FULL, n, Number(Boolean(e.full)));
    feat_set(p, PLACE_FIT_HOLLOW, n, Number(Boolean(e.hollow)));
  }
  return PLACE_PACK_OK;
}

function feat_put(p, e, i, kind) {
  const n = p.laid;
  const code = piece_head(p, e, i, n, kind);
  if (code !== PLACE_PACK_OK) return code;
  p.laid += 1;
  return piece_own(p, e, i, n, kind);
}

// A strike mark: its age in world turns, and whether it is glass.
function strike_put(p, e, i) {
  const n = p.laid;
  const code = piece_head(p, e, i, n, FEAT_MARK);
  if (code !== PLACE_PACK_OK) return code;
  if (!byte_ok(e.age)) return fail(p, PLACE_PACK_ERR_RANGE, feat_name(p, i, 'age'));
  feat_set(p, PLACE_FIT_GLASS, n, Number(Boolean(e.glass)));
  feat_set(p, PLACE_FIT_AGE, n, e.age);
  p.laid += 1;
  return PLACE_PACK_OK;
}

// One pass over the baked pieces: pass 0 lays the bushes and slabs, pass 1 the stones, cups and the cave's, each in the baked order.
function feats_pass(p, feats, pass) {
  for (let i = 0; i < feats.length; i++) {
    const kind = kind_of(feats[i].kind);
    if (kind === 0) return fail(p, PLACE_PACK_ERR_WORD, feat_name(p, i, 'kind'));
    if ((kind === FEAT_BUSH || kind === FEAT_SLAB) !== (pass === 0)) continue;
    const code = feat_put(p, feats[i], i, kind);
    if (code !== PLACE_PACK_OK) return code;
  }
  return PLACE_PACK_OK;
}

// The pieces of a fit in the order the lists keep (store/level.mjs feats_make, written again here because land/ may not import store/): the
// bushes and slabs, then the stones, cups and the cave's, then the strike marks. The save writes a slab by its place in this list.
function pieces_write(p, f) {
  p.laid = 0;
  p.list = 'feats';
  let code = feats_pass(p, f.feats, 0);
  if (code === PLACE_PACK_OK) code = feats_pass(p, f.feats, 1);
  p.list = 'strikes';
  for (let i = 0; i < f.strikes.length && code === PLACE_PACK_OK; i++) code = strike_put(p, f.strikes[i], i);
  return code;
}

// The find slots: x, y and whether the first kind is a pearl (the slot's other kinds and its chance are not carried).
function finds_write(p, f) {
  const at = p.fit_at + PLACE_FIT_FIND_X * p.feat_n;
  for (let i = 0; i < p.find_n; i++) {
    const s = f.findSlots[i];
    if (!byte_ok(s.x)) return fail(p, PLACE_PACK_ERR_RANGE, 'fit ' + p.fit + ' findSlots[' + i + '].x');
    if (!byte_ok(s.y)) return fail(p, PLACE_PACK_ERR_RANGE, 'fit ' + p.fit + ' findSlots[' + i + '].y');
    if (!Array.isArray(s.kinds)) return fail(p, PLACE_PACK_ERR_SHAPE, 'fit ' + p.fit + ' findSlots[' + i + '].kinds');
    p.out[at + i] = s.x;
    p.out[at + p.find_n * (PLACE_FIT_FIND_Y - PLACE_FIT_FIND_X) + i] = s.y;
    p.out[at + p.find_n * (PLACE_FIT_FIND_PEARL - PLACE_FIT_FIND_X) + i] = s.kinds[0] === 'pearl' ? 1 : 0;
  }
  return PLACE_PACK_OK;
}

// The pod slots: x, y (the slot's on, forced and herd are not carried).
function pods_write(p, f) {
  const at = p.fit_at + PLACE_FIT_FEAT_ARRAYS * p.feat_n + PLACE_FIT_FIND_ARRAYS * p.find_n;
  for (let i = 0; i < p.pod_n; i++) {
    const s = f.podSlots[i];
    if (!byte_ok(s.x)) return fail(p, PLACE_PACK_ERR_RANGE, 'fit ' + p.fit + ' podSlots[' + i + '].x');
    if (!byte_ok(s.y)) return fail(p, PLACE_PACK_ERR_RANGE, 'fit ' + p.fit + ' podSlots[' + i + '].y');
    p.out[at + i] = s.x;
    p.out[at + p.pod_n * (PLACE_FIT_POD_Y - PLACE_FIT_POD_X) + i] = s.y;
  }
  return PLACE_PACK_OK;
}

// One fit: its entry in the table (where its lists start, how many of each) and its lists.
function fit_write(p, f, n, at) {
  const entry = p.at_fit + PLACE_FIT_ENTRY * n;
  p.fit = n;
  p.fit_at = at;
  p.feat_n = f.feats.length + f.strikes.length;
  p.find_n = f.findSlots.length;
  p.pod_n = f.podSlots.length;
  put(p.out, entry, 4, at);
  p.out[entry + 4] = p.feat_n;
  p.out[entry + 5] = p.find_n;
  p.out[entry + 6] = p.pod_n;
  let code = pieces_write(p, f);
  if (code === PLACE_PACK_OK) code = finds_write(p, f);
  if (code === PLACE_PACK_OK) code = pods_write(p, f);
  return code;
}

function fits_write(p, grid) {
  let at = p.at_fit + PLACE_FIT_ENTRY * p.fit_n;
  for (let n = 0; n < p.fit_n; n++) {
    const code = fit_write(p, fit_of(grid, n), n, at);
    if (code !== PLACE_PACK_OK) return code;
    at += fit_bytes(fit_of(grid, n));
  }
  return PLACE_PACK_OK;
}

// ---- the entry

// Packs one place into p.out: its bytes are p.out[0 .. p.size). Returns PLACE_PACK_OK, or a PLACE_PACK_ERR_ code with p.field naming the
// field that failed and p.size 0. `place` and `grid` are the baker's records of the place file, with the cell and the seed.
export function place_pack(p, place, grid, cell, seed) {
  p.field = '';
  let code = plan(p, place, grid, cell, seed);
  if (code !== PLACE_PACK_OK) { p.size = 0; return code; }
  p.out.fill(0, 0, p.size);
  code = header_write(p, grid, cell, seed);
  if (code === PLACE_PACK_OK) code = grid_write(p, grid);
  if (code === PLACE_PACK_OK) code = ground_write(p, place);
  if (code === PLACE_PACK_OK) code = lists_write(p, place, grid);
  if (code === PLACE_PACK_OK) code = fits_write(p, grid);
  if (code !== PLACE_PACK_OK) p.size = 0;
  return code;
}

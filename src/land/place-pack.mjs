// A place packed: the baker's records of one place (the `place` and `grid` of a place file, with its cell and seed) made into the bytes of
// a place record (docs/place-format-2.md). This is the one place where the baked words become codes: a piece's kind letter, a slab's
// `under`, an opening's side, the ground's name, an id such as b3, a find slot's first kind. It never clips a number and never skips a
// piece: what the format has no room for is refused with a code and the field's name (docs/place-format-2.md, 'What the writer refuses').
import {
  PLACE_MAGIC, PLACE_FORMAT, PLACE_W, PLACE_H, PLACE_FIT_MAX, PLACE_BY_N, PLACE_HEADER, PLACE_AT_FORMAT, PLACE_AT_CELL, PLACE_AT_SEED,
  PLACE_AT_BYTES, PLACE_AT_W, PLACE_AT_H, PLACE_AT_APRON, PLACE_AT_LAYER_N, PLACE_AT_GROUND, PLACE_AT_SPAWN_X, PLACE_AT_SPAWN_Y,
  PLACE_AT_FIT_N, PLACE_AT_COMP_SIDE, PLACE_AT_DECAL_N, PLACE_AT_PROP_N, PLACE_AT_CROWN_N, PLACE_AT_OPEN_N, PLACE_AT_FIT_BY,
  PLACE_START_GRID, PLACE_START_GROUND, PLACE_START_DECAL, PLACE_START_PROP, PLACE_START_CROWN, PLACE_START_OPEN, PLACE_START_FIT,
  PLACE_SIDES, PLACE_GRID_LAYERS, PLACE_DECAL_BYTES, PLACE_PROP_BYTES, PLACE_CROWN_BYTES, PLACE_OPEN_BYTES, PLACE_FIT_ENTRY,
  PLACE_FIT_KIND, PLACE_FIT_ID, PLACE_FIT_X, PLACE_FIT_Y, PLACE_FIT_UNDER, PLACE_FIT_CH, PLACE_FIT_FULL, PLACE_FIT_HOLLOW,
  PLACE_FIT_GLASS, PLACE_FIT_AGE, PLACE_FIT_FIND_X, PLACE_FIT_FIND_Y, PLACE_FIT_FIND_PEARL, PLACE_FIT_POD_X, PLACE_FIT_POD_Y,
  PLACE_FIT_ARRAYS, PLACE_FIT_FEAT_ARRAYS, PLACE_FIT_FIND_ARRAYS, PLACE_AT_AREA_N, PLACE_AREA_BYTES, PLACE_AREA_MAX,
} from '../data/place-file.mjs';
import { LIFE_KIND_NAMES } from './life-k.mjs';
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
const LISTS_WORST = U16_MAX * (PLACE_DECAL_BYTES + PLACE_PROP_BYTES + PLACE_CROWN_BYTES) + BYTE_MAX * PLACE_OPEN_BYTES;
const WORST = PLACE_HEADER + GRID_N * PLACE_GRID_LAYERS + BYTE_MAX * GROUND_M * 2 + LISTS_WORST + PLACE_AREA_MAX * PLACE_AREA_BYTES
  + PLACE_FIT_MAX * FIT_WORST + 32;

// The keys of the baked grid's nine layers, in the order of the format.
const GRID_KEY = ['tiles', 'reach', 'clear', 'shelter', 'press', 'steep', 'rimSteps', 'compId', 'raised'];
// A baked side's letter: its code is its place here, which is the order of PLACE_SIDE_*.
const SIDE_KEY = ['N', 'S', 'W', 'E'];

// The record a place is packed in, made once: the buffer, and what a pass keeps (counts, where each section starts, the fit being laid).
export function placepack_new() {
  return {
    out: new Uint8Array(WORST), size: 0, field: '',
    layer_n: 0, decal_n: 0, prop_n: 0, crown_n: 0, open_n: 0, area_n: 0, fit_n: 0, fits_bytes: 0,
    at_grid: 0, at_ground: 0, at_decal: 0, at_prop: 0, at_crown: 0, at_open: 0, at_area: 0, at_fit: 0,
    fit: 0, fit_at: 0, feat_n: 0, find_n: 0, pod_n: 0, list: '', laid: 0,
  };
}

// Refuses with the code and the name of the field.
function fail(p, code, field) {
  p.field = field;
  return code;
}
function pad4(n) {
  return (n + 3) & ~3;
}
// Does the number fit the width: a whole number, a byte, two bytes signed or not?
function byte_ok(v) {
  return Number.isInteger(v) && v >= 0 && v <= BYTE_MAX;
}
function i16_ok(v) {
  return Number.isInteger(v) && v >= I16_MIN && v <= I16_MAX;
}
function u16_ok(v) {
  return Number.isInteger(v) && v >= 0 && v <= U16_MAX;
}
// The value's low `bytes` bytes at `at`, little-endian.
function put(out, at, bytes, value) {
  for (let i = 0; i < bytes; i++) out[at + i] = (value >>> (8 * i)) & 0xff;
}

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

// The kind each key of a baked piece belongs to; 0 is every kind. A key that is not here has no field in the format.
const KEY_OWNER = {
  id: 0, kind: 0, x: 0, y: 0, under: FEAT_SLAB, ch: FEAT_STONE, full: FEAT_CUP, hollow: FEAT_CUP, age: FEAT_MARK, glass: FEAT_MARK,
};

// The first key of the piece the format has no field for, or '' when there is none. A bush with a `tree`, say, is refused here.
function key_unknown(kind, piece) {
  for (const key in piece) if (KEY_OWNER[key] !== 0 && KEY_OWNER[key] !== kind) return key;
  return '';
}

// Are the records the shape of the format: 24 x 28 tiles, and the picture one tile of apron wider each way?
function shape_check(p, place, grid) {
  if (!place || !grid) return fail(p, PLACE_PACK_ERR_SHAPE, 'place or grid');
  if (grid.w !== PLACE_W) return fail(p, PLACE_PACK_ERR_SHAPE, 'grid.w');
  if (grid.h !== PLACE_H) return fail(p, PLACE_PACK_ERR_SHAPE, 'grid.h');
  if (place.w !== PLACE_W + 2 * APRON) return fail(p, PLACE_PACK_ERR_SHAPE, 'place.w');
  if (place.h !== PLACE_H + 2 * APRON) return fail(p, PLACE_PACK_ERR_SHAPE, 'place.h');
  return PLACE_PACK_OK;
}

// Do the cell and the seed fit the header's fields, and does the grid say which fit each set of shut sides takes and hold its spawn areas?
function numbers_check(p, grid, cell, seed) {
  if (!u16_ok(cell)) return fail(p, PLACE_PACK_ERR_RANGE, 'cell');
  if (!Number.isInteger(seed) || seed < 0 || seed > U32_MAX) return fail(p, PLACE_PACK_ERR_RANGE, 'seed');
  if (!grid.fits || !grid.fits.by || !Array.isArray(grid.fits.list)) return fail(p, PLACE_PACK_ERR_SHAPE, 'grid.fits');
  if (!Array.isArray(grid.spawns)) return fail(p, PLACE_PACK_ERR_SHAPE, 'grid.spawns');
  return PLACE_PACK_OK;
}

// The counts of the place's lists, and that each fits its field.
function counts_check(p, place, grid) {
  p.layer_n = place.ground.length;
  p.decal_n = place.decals.length;
  p.prop_n = place.props.length;
  p.crown_n = place.canopy.length;
  p.open_n = grid.openings.length;
  p.area_n = grid.spawns.length;
  p.fit_n = 1 + grid.fits.list.length;
  if (p.layer_n > BYTE_MAX) return fail(p, PLACE_PACK_ERR_COUNT, 'place.ground');
  if (!u16_ok(p.decal_n)) return fail(p, PLACE_PACK_ERR_COUNT, 'place.decals');
  if (!u16_ok(p.prop_n)) return fail(p, PLACE_PACK_ERR_COUNT, 'place.props');
  if (!u16_ok(p.crown_n)) return fail(p, PLACE_PACK_ERR_COUNT, 'place.canopy');
  if (p.open_n > BYTE_MAX) return fail(p, PLACE_PACK_ERR_COUNT, 'grid.openings');
  if (p.area_n > PLACE_AREA_MAX) return fail(p, PLACE_PACK_ERR_COUNT, 'grid.spawns');
  if (p.fit_n > PLACE_FIT_MAX) return fail(p, PLACE_PACK_ERR_COUNT, 'grid.fits.list');
  return PLACE_PACK_OK;
}

// The fit n's lists: the grid's own for 0, else grid.fits.list[n - 1]; the two have the same four keys.
function fit_of(grid, n) {
  return n === 0 ? grid : grid.fits.list[n - 1];
}

// One fit's lists: each is there, the pieces (set pieces and strike marks together) are at most FEAT_MAX, the slots at most a byte each.
function fit_check(p, f) {
  if (!f || !Array.isArray(f.feats) || !Array.isArray(f.strikes)) return fail(p, PLACE_PACK_ERR_SHAPE, 'fit ' + p.fit);
  if (!Array.isArray(f.findSlots) || !Array.isArray(f.podSlots)) return fail(p, PLACE_PACK_ERR_SHAPE, 'fit ' + p.fit);
  if (f.feats.length + f.strikes.length > FEAT_MAX) return fail(p, PLACE_PACK_ERR_COUNT, 'fit ' + p.fit + ' feats');
  if (f.findSlots.length > BYTE_MAX) return fail(p, PLACE_PACK_ERR_COUNT, 'fit ' + p.fit + ' findSlots');
  if (f.podSlots.length > BYTE_MAX) return fail(p, PLACE_PACK_ERR_COUNT, 'fit ' + p.fit + ' podSlots');
  p.fits_bytes += PLACE_FIT_FEAT_ARRAYS * (f.feats.length + f.strikes.length);
  p.fits_bytes += PLACE_FIT_FIND_ARRAYS * f.findSlots.length + POD_ARRAYS * f.podSlots.length;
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
  p.at_area = p.at_open + pad4(p.open_n * PLACE_OPEN_BYTES);
  p.at_fit = p.at_area + pad4(p.area_n * PLACE_AREA_BYTES);
  p.size = p.at_fit + pad4(PLACE_FIT_ENTRY * p.fit_n + p.fits_bytes);
}

function plan(p, place, grid, cell, seed) {
  let code = shape_check(p, place, grid);
  if (code === PLACE_PACK_OK) code = numbers_check(p, grid, cell, seed);
  if (code === PLACE_PACK_OK) code = counts_check(p, place, grid);
  p.fits_bytes = 0;
  for (let n = 0; n < p.fit_n && code === PLACE_PACK_OK; n++) {
    p.fit = n;
    code = fit_check(p, fit_of(grid, n));
  }
  if (code === PLACE_PACK_OK) sections_plan(p);
  return code;
}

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
  out[PLACE_AT_AREA_N] = p.area_n;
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

// The spawn areas of the grid (the walk grid's own tiles, not the picture's, which the place's copy shifts by the apron): all the x, all the
// y, all the w, all the h, then each area's kind, the number of its species word.
function areas_write(p, grid) {
  const list = grid.spawns;
  const n = list.length;
  for (let i = 0; i < n; i++) {
    const a = list[i];
    const name = 'grid.spawns[' + i + '].';
    if (!Array.isArray(a.species) || a.species.length !== 1) return fail(p, PLACE_PACK_ERR_WORD, name + 'species');
    const kind = LIFE_KIND_NAMES.indexOf(a.species[0]);
    if (kind < 0) return fail(p, PLACE_PACK_ERR_WORD, name + 'species');
    if (!byte_ok(a.x)) return fail(p, PLACE_PACK_ERR_RANGE, name + 'x');
    if (!byte_ok(a.y)) return fail(p, PLACE_PACK_ERR_RANGE, name + 'y');
    if (!byte_ok(a.w)) return fail(p, PLACE_PACK_ERR_RANGE, name + 'w');
    if (!byte_ok(a.h)) return fail(p, PLACE_PACK_ERR_RANGE, name + 'h');
    p.out[p.at_area + i] = a.x;
    p.out[p.at_area + n + i] = a.y;
    p.out[p.at_area + 2 * n + i] = a.w;
    p.out[p.at_area + 3 * n + i] = a.h;
    p.out[p.at_area + 4 * n + i] = kind;
  }
  return PLACE_PACK_OK;
}

function lists_write(p, place, grid) {
  let code = xyk_write(p, 'place.decals', place.decals, p.at_decal);
  if (code === PLACE_PACK_OK) code = props_write(p, place);
  if (code === PLACE_PACK_OK) code = xyk_write(p, 'place.canopy', place.canopy, p.at_crown);
  if (code === PLACE_PACK_OK) code = open_write(p, grid);
  if (code === PLACE_PACK_OK) code = areas_write(p, grid);
  return code;
}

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
  const id = Number(e.id.slice(1)) || 0;   // b3 is 3; the cave's `g` and `d` have none and are 0
  if (!byte_ok(id)) return fail(p, PLACE_PACK_ERR_RANGE, feat_name(p, i, 'id'));
  if (!byte_ok(e.x)) return fail(p, PLACE_PACK_ERR_RANGE, feat_name(p, i, 'x'));
  if (!byte_ok(e.y)) return fail(p, PLACE_PACK_ERR_RANGE, feat_name(p, i, 'y'));
  feat_set(p, PLACE_FIT_KIND, n, kind);
  feat_set(p, PLACE_FIT_ID, n, id);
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

// x then y of each slot, a byte each, from `at`. A slot's other keys (a find's chance and later kinds, a pod's on, forced, herd) are not.
function slots_write(p, name, list, at) {
  for (let i = 0; i < list.length; i++) {
    if (!byte_ok(list[i].x)) return fail(p, PLACE_PACK_ERR_RANGE, 'fit ' + p.fit + ' ' + name + '[' + i + '].x');
    if (!byte_ok(list[i].y)) return fail(p, PLACE_PACK_ERR_RANGE, 'fit ' + p.fit + ' ' + name + '[' + i + '].y');
    p.out[at + i] = list[i].x;
    p.out[at + list.length + i] = list[i].y;
  }
  return PLACE_PACK_OK;
}

// The find slots, and for each whether its first kind is a pearl.
function finds_write(p, f) {
  const at = p.fit_at + PLACE_FIT_FIND_X * p.feat_n;
  const code = slots_write(p, 'findSlots', f.findSlots, at);
  for (let i = 0; i < p.find_n && code === PLACE_PACK_OK; i++) {
    if (!Array.isArray(f.findSlots[i].kinds)) return fail(p, PLACE_PACK_ERR_SHAPE, 'fit ' + p.fit + ' findSlots[' + i + '].kinds');
    p.out[at + p.find_n * (PLACE_FIT_FIND_PEARL - PLACE_FIT_FIND_X) + i] = f.findSlots[i].kinds[0] === 'pearl' ? 1 : 0;
  }
  return code;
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
  const pods = at + PLACE_FIT_FEAT_ARRAYS * p.feat_n + PLACE_FIT_FIND_ARRAYS * p.find_n;
  if (code === PLACE_PACK_OK) code = slots_write(p, 'podSlots', f.podSlots, pods);
  return code;
}

// Every fit, one after the other from the end of the table.
function fits_write(p, grid) {
  let at = p.at_fit + PLACE_FIT_ENTRY * p.fit_n;
  for (let n = 0; n < p.fit_n; n++) {
    const code = fit_write(p, fit_of(grid, n), n, at);
    if (code !== PLACE_PACK_OK) return code;
    at += PLACE_FIT_FEAT_ARRAYS * p.feat_n + PLACE_FIT_FIND_ARRAYS * p.find_n + POD_ARRAYS * p.pod_n;
  }
  return PLACE_PACK_OK;
}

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

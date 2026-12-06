// The reader of a place record (docs/place-format-3.md): the bytes come in from the caller (the page fetches the file, a test makes them
// with land/place-pack.mjs, the device has them in a buffer); nothing here touches a file or the page. A bad file comes back as a code,
// never a throw. The reader is a view: the record it fills holds the header's numbers and typed arrays that look into the bytes
// themselves, so nothing of a place is copied and no list is made.
import {
  PLACE_MAGIC, PLACE_FORMAT, PLACE_W, PLACE_H, PLACE_FIT_MAX, PLACE_BY_N, PLACE_HEADER, PLACE_AT_FORMAT, PLACE_AT_CELL, PLACE_AT_SEED,
  PLACE_AT_BYTES, PLACE_AT_W, PLACE_AT_H, PLACE_AT_APRON, PLACE_AT_LAYER_N, PLACE_AT_GROUND, PLACE_AT_SPAWN_X, PLACE_AT_SPAWN_Y,
  PLACE_AT_FIT_N, PLACE_AT_COMP_SIDE, PLACE_AT_DECAL_N, PLACE_AT_PROP_N, PLACE_AT_CROWN_N, PLACE_AT_OPEN_N, PLACE_AT_FIT_BY,
  PLACE_START_GRID, PLACE_START_GROUND, PLACE_START_DECAL, PLACE_START_PROP, PLACE_START_CROWN, PLACE_START_OPEN, PLACE_START_FIT,
  PLACE_SIDES, PLACE_GRID_LAYERS, PLACE_DECAL_BYTES, PLACE_PROP_BYTES, PLACE_CROWN_BYTES, PLACE_OPEN_BYTES, PLACE_FIT_ENTRY,
  PLACE_FIT_FEAT_ARRAYS, PLACE_FIT_FIND_ARRAYS, PLACE_FIT_ARRAYS, PLACE_AT_AREA_N, PLACE_AREA_BYTES, PLACE_AREA_MAX, PLACE_BARE_BYTES,
} from '../data/place-file.mjs';
import { APRON } from '../data/walk.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';

export const PLACE_VIEW_OK = 0;
export const PLACE_VIEW_ERR_FORMAT = 1;   // not a record of this format: another magic, format or shape, or a header number no place has
export const PLACE_VIEW_ERR_SIZE = 2;     // shorter than the header says, or a section or a fit's lists run past the end
export const PLACE_VIEW_ERR_ALIGN = 3;    // the bytes do not start on a multiple of 4 in their buffer

const GRID_N = PLACE_W * PLACE_H;
const GROUND_M = (PLACE_W + 2 * APRON + 1) * (PLACE_H + 2 * APRON + 1);   // grid points of the ground a layer holds
const POD_ARRAYS = PLACE_FIT_ARRAYS - PLACE_FIT_FEAT_ARRAYS - PLACE_FIT_FIND_ARRAYS;

// One fit's lists, made once: fit_n counts of the three lists and the fifteen arrays.
function fit_new() {
  return {
    feat_n: 0, find_n: 0, pod_n: 0,
    feat_kind: new Uint8Array(0), feat_id: new Uint8Array(0), feat_x: new Uint8Array(0), feat_y: new Uint8Array(0),
    feat_under: new Uint8Array(0), feat_ch: new Uint8Array(0), feat_full: new Uint8Array(0), feat_hollow: new Uint8Array(0),
    feat_glass: new Uint8Array(0), feat_age: new Uint8Array(0),
    find_x: new Uint8Array(0), find_y: new Uint8Array(0), find_pearl: new Uint8Array(0), pod_x: new Uint8Array(0), pod_y: new Uint8Array(0),
  };
}

// The record, made once and filled again by each place_view: with ok 0 it holds no place. Every field a place has is named here.
export function place_new() {
  const out = {
    ok: 0, cell: 0, seed: 0, bytes: 0, width: 0, height: 0, apron: 0, layer_n: 0, ground: 0, spawn_x: 0, spawn_y: 0, fit_n: 0,
    decal_n: 0, prop_n: 0, crown_n: 0, open_n: 0, area_n: 0,
    comp_side: new Uint8Array(PLACE_SIDES), fit_by: new Uint8Array(PLACE_BY_N),
    tiles: new Uint8Array(0), reach: new Uint8Array(0), clear: new Uint8Array(0), shelter: new Uint8Array(0), press: new Uint8Array(0),
    steep: new Uint8Array(0), rim: new Uint8Array(0), comp: new Uint8Array(0), raised: new Uint8Array(0),
    layer: new Uint16Array(0),
    decal_x: new Int16Array(0), decal_y: new Int16Array(0), decal_kind: new Uint8Array(0),
    prop_x: new Int16Array(0), prop_y: new Int16Array(0), prop_sort: new Int16Array(0), prop_kind: new Uint8Array(0),
    crown_x: new Int16Array(0), crown_y: new Int16Array(0), crown_kind: new Uint8Array(0),
    open_side: new Uint8Array(0), open_from: new Uint8Array(0), open_to: new Uint8Array(0),
    area_x: new Uint8Array(0), area_y: new Uint8Array(0), area_w: new Uint8Array(0), area_h: new Uint8Array(0),
    area_kind: new Uint8Array(0), bare: new Uint8Array(0),
    fit: [],
  };
  for (let i = 0; i < PLACE_FIT_MAX; i++) out.fit.push(fit_new());
  return out;
}

function number_at(bytes, at, length) {
  let value = 0;
  for (let i = length - 1; i >= 0; i--) value = value * 256 + bytes[at + i];
  return value;
}

// Is the shape the header names the one this reader holds?
function shape_ok(bytes) {
  return bytes[PLACE_AT_W] === PLACE_W && bytes[PLACE_AT_H] === PLACE_H && bytes[PLACE_AT_APRON] === APRON ? 1 : 0;
}

// Does the header name the format and the shape this reader holds? The format is read through a 2-byte array, the machine's own order: on
// a machine that is not little-endian it is not 2 and the record is refused, so a wrong order cannot pass.
function head_check(bytes) {
  if (bytes === null || bytes.length < PLACE_HEADER) return PLACE_VIEW_ERR_SIZE;
  if (bytes.byteOffset % 4 !== 0) return PLACE_VIEW_ERR_ALIGN;
  for (let i = 0; i < PLACE_MAGIC.length; i++) if (bytes[i] !== PLACE_MAGIC[i]) return PLACE_VIEW_ERR_FORMAT;
  if (new Uint16Array(bytes.buffer, bytes.byteOffset + PLACE_AT_FORMAT, 1)[0] !== PLACE_FORMAT) return PLACE_VIEW_ERR_FORMAT;
  if (number_at(bytes, PLACE_AT_BYTES, 4) !== bytes.length) return PLACE_VIEW_ERR_SIZE;
  return shape_ok(bytes) === 1 ? PLACE_VIEW_OK : PLACE_VIEW_ERR_FORMAT;
}

// The header's numbers into out, and the two small arrays of it.
function head_read(bytes, out) {
  out.bytes = bytes.length;
  out.cell = number_at(bytes, PLACE_AT_CELL, 2);
  out.seed = number_at(bytes, PLACE_AT_SEED, 4);
  out.width = bytes[PLACE_AT_W];
  out.height = bytes[PLACE_AT_H];
  out.apron = bytes[PLACE_AT_APRON];
  out.layer_n = bytes[PLACE_AT_LAYER_N];
  out.ground = bytes[PLACE_AT_GROUND];
  out.spawn_x = bytes[PLACE_AT_SPAWN_X];
  out.spawn_y = bytes[PLACE_AT_SPAWN_Y];
  out.fit_n = bytes[PLACE_AT_FIT_N];
  out.decal_n = number_at(bytes, PLACE_AT_DECAL_N, 2);
  out.prop_n = number_at(bytes, PLACE_AT_PROP_N, 2);
  out.crown_n = number_at(bytes, PLACE_AT_CROWN_N, 2);
  out.open_n = bytes[PLACE_AT_OPEN_N];
  out.area_n = bytes[PLACE_AT_AREA_N];
  out.comp_side = bytes.subarray(PLACE_AT_COMP_SIDE, PLACE_AT_COMP_SIDE + PLACE_SIDES);
  out.fit_by = bytes.subarray(PLACE_AT_FIT_BY, PLACE_AT_FIT_BY + PLACE_BY_N);
}

// Does a section of `size` bytes at `at` start on a multiple of 4, after the header, and end inside the record?
function span_ok(bytes, at, size) {
  return at % 4 === 0 && at >= PLACE_HEADER && at + size <= bytes.length ? 1 : 0;
}

// Are the header's fit count, ground and fit_by ones a place has?
function codes_ok(out) {
  if (out.fit_n < 1 || out.fit_n > PLACE_FIT_MAX || out.ground > GROUND_CAVE || out.area_n > PLACE_AREA_MAX) return 0;
  for (let i = 0; i < PLACE_BY_N; i++) if (out.fit_by[i] >= out.fit_n) return 0;
  return 1;
}

// Where the spawn areas start: the openings' bytes padded to a multiple of 4 after the openings start. The header holds no start for them.
function area_at(bytes, out) {
  return number_at(bytes, PLACE_START_OPEN, 4) + ((out.open_n * PLACE_OPEN_BYTES + 3) & ~3);
}

// Where the bare tiles start: the spawn areas' bytes padded to a multiple of 4 after the areas start. The header holds no start for them.
function bare_at(bytes, out) {
  return area_at(bytes, out) + ((out.area_n * PLACE_AREA_BYTES + 3) & ~3);
}

// Do the spawn areas, area_n of them padded to a multiple of 4, and the bare tiles after them end where the fits start?
function areas_ok(bytes, out) {
  return bare_at(bytes, out) + PLACE_BARE_BYTES === number_at(bytes, PLACE_START_FIT, 4) ? 1 : 0;
}

// Does every section lie inside the record?
function sections_ok(bytes, out) {
  return span_ok(bytes, number_at(bytes, PLACE_START_GRID, 4), GRID_N * PLACE_GRID_LAYERS)
    && span_ok(bytes, number_at(bytes, PLACE_START_GROUND, 4), out.layer_n * GROUND_M * 2)
    && span_ok(bytes, number_at(bytes, PLACE_START_DECAL, 4), out.decal_n * PLACE_DECAL_BYTES)
    && span_ok(bytes, number_at(bytes, PLACE_START_PROP, 4), out.prop_n * PLACE_PROP_BYTES)
    && span_ok(bytes, number_at(bytes, PLACE_START_CROWN, 4), out.crown_n * PLACE_CROWN_BYTES)
    && span_ok(bytes, number_at(bytes, PLACE_START_OPEN, 4), out.open_n * PLACE_OPEN_BYTES)
    && areas_ok(bytes, out)
    && span_ok(bytes, number_at(bytes, PLACE_START_FIT, 4), out.fit_n * PLACE_FIT_ENTRY) ? 1 : 0;
}

// Do the lists of fit n lie inside the record, after the table of fits?
function fit_ok(bytes, out, fit_index) {
  const entry = number_at(bytes, PLACE_START_FIT, 4) + fit_index * PLACE_FIT_ENTRY;
  const at = number_at(bytes, entry, 4);
  const size = PLACE_FIT_FEAT_ARRAYS * bytes[entry + 4] + PLACE_FIT_FIND_ARRAYS * bytes[entry + 5] + POD_ARRAYS * bytes[entry + 6];
  return at >= number_at(bytes, PLACE_START_FIT, 4) + out.fit_n * PLACE_FIT_ENTRY && at + size <= bytes.length ? 1 : 0;
}

// The grid's nine layers and the ground, each a view of its own bytes.
function grid_view(bytes, out) {
  const at = number_at(bytes, PLACE_START_GRID, 4);
  out.tiles = bytes.subarray(at, at + GRID_N);
  out.reach = bytes.subarray(at + GRID_N, at + 2 * GRID_N);
  out.clear = bytes.subarray(at + 2 * GRID_N, at + 3 * GRID_N);
  out.shelter = bytes.subarray(at + 3 * GRID_N, at + 4 * GRID_N);
  out.press = bytes.subarray(at + 4 * GRID_N, at + 5 * GRID_N);
  out.steep = bytes.subarray(at + 5 * GRID_N, at + 6 * GRID_N);
  out.rim = bytes.subarray(at + 6 * GRID_N, at + 7 * GRID_N);
  out.comp = bytes.subarray(at + 7 * GRID_N, at + 8 * GRID_N);
  out.raised = bytes.subarray(at + 8 * GRID_N, at + 9 * GRID_N);
  out.layer = new Uint16Array(bytes.buffer, bytes.byteOffset + number_at(bytes, PLACE_START_GROUND, 4), out.layer_n * GROUND_M);
}

// The drawn place's lists and the openings, each field a view; a field is all the entries' x, then all their y, and so on.
function lists_view(bytes, out) {
  const base = bytes.byteOffset;
  const decal = number_at(bytes, PLACE_START_DECAL, 4);
  const prop = number_at(bytes, PLACE_START_PROP, 4);
  const crown = number_at(bytes, PLACE_START_CROWN, 4);
  const open = number_at(bytes, PLACE_START_OPEN, 4);
  out.decal_x = new Int16Array(bytes.buffer, base + decal, out.decal_n);
  out.decal_y = new Int16Array(bytes.buffer, base + decal + out.decal_n * 2, out.decal_n);
  out.decal_kind = bytes.subarray(decal + out.decal_n * 4, decal + out.decal_n * 5);
  out.prop_x = new Int16Array(bytes.buffer, base + prop, out.prop_n);
  out.prop_y = new Int16Array(bytes.buffer, base + prop + out.prop_n * 2, out.prop_n);
  out.prop_sort = new Int16Array(bytes.buffer, base + prop + out.prop_n * 4, out.prop_n);
  out.prop_kind = bytes.subarray(prop + out.prop_n * 6, prop + out.prop_n * 7);
  out.crown_x = new Int16Array(bytes.buffer, base + crown, out.crown_n);
  out.crown_y = new Int16Array(bytes.buffer, base + crown + out.crown_n * 2, out.crown_n);
  out.crown_kind = bytes.subarray(crown + out.crown_n * 4, crown + out.crown_n * 5);
  out.open_side = bytes.subarray(open, open + out.open_n);
  out.open_from = bytes.subarray(open + out.open_n, open + out.open_n * 2);
  out.open_to = bytes.subarray(open + out.open_n * 2, open + out.open_n * 3);
  const area = area_at(bytes, out);
  const count = out.area_n;
  out.area_x = bytes.subarray(area, area + count);
  out.area_y = bytes.subarray(area + count, area + 2 * count);
  out.area_w = bytes.subarray(area + 2 * count, area + 3 * count);
  out.area_h = bytes.subarray(area + 3 * count, area + 4 * count);
  out.area_kind = bytes.subarray(area + 4 * count, area + 5 * count);
  const bare = bare_at(bytes, out);
  out.bare = bytes.subarray(bare, bare + PLACE_BARE_BYTES);
}

// Fit n's fifteen arrays into `fit`, each a view of the record's own bytes.
function fit_view(bytes, fit_index, fit) {
  const entry = number_at(bytes, PLACE_START_FIT, 4) + fit_index * PLACE_FIT_ENTRY;
  const at = number_at(bytes, entry, 4);
  const fe = bytes[entry + 4];
  const fi = bytes[entry + 5];
  const po = bytes[entry + 6];
  fit.feat_n = fe;
  fit.find_n = fi;
  fit.pod_n = po;
  fit.feat_kind = bytes.subarray(at, at + fe);
  fit.feat_id = bytes.subarray(at + fe, at + 2 * fe);
  fit.feat_x = bytes.subarray(at + 2 * fe, at + 3 * fe);
  fit.feat_y = bytes.subarray(at + 3 * fe, at + 4 * fe);
  fit.feat_under = bytes.subarray(at + 4 * fe, at + 5 * fe);
  fit.feat_ch = bytes.subarray(at + 5 * fe, at + 6 * fe);
  fit.feat_full = bytes.subarray(at + 6 * fe, at + 7 * fe);
  fit.feat_hollow = bytes.subarray(at + 7 * fe, at + 8 * fe);
  fit.feat_glass = bytes.subarray(at + 8 * fe, at + 9 * fe);
  fit.feat_age = bytes.subarray(at + 9 * fe, at + 10 * fe);
  fit.find_x = bytes.subarray(at + 10 * fe, at + 10 * fe + fi);
  fit.find_y = bytes.subarray(at + 10 * fe + fi, at + 10 * fe + 2 * fi);
  fit.find_pearl = bytes.subarray(at + 10 * fe + 2 * fi, at + 10 * fe + 3 * fi);
  fit.pod_x = bytes.subarray(at + 10 * fe + 3 * fi, at + 10 * fe + 3 * fi + po);
  fit.pod_y = bytes.subarray(at + 10 * fe + 3 * fi + po, at + 10 * fe + 3 * fi + 2 * po);
}

// Looks at the record in `bytes` and fills out with it. Returns PLACE_VIEW_OK, or a PLACE_VIEW_ERR_ code with out.ok 0. `bytes` must stay
// as it is while out is used: out looks into it.
export function place_view(bytes, out) {
  out.ok = 0;
  const code = head_check(bytes);
  if (code !== PLACE_VIEW_OK) return code;
  head_read(bytes, out);
  if (codes_ok(out) === 0) return PLACE_VIEW_ERR_FORMAT;
  if (sections_ok(bytes, out) === 0) return PLACE_VIEW_ERR_SIZE;
  for (let i = 0; i < out.fit_n; i++) if (fit_ok(bytes, out, i) === 0) return PLACE_VIEW_ERR_SIZE;
  grid_view(bytes, out);
  lists_view(bytes, out);
  for (let i = 0; i < out.fit_n; i++) fit_view(bytes, i, out.fit[i]);
  out.ok = 1;
  return PLACE_VIEW_OK;
}

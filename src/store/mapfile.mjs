// The reader of a seed's map.bin (docs/map.md): the bytes come in from the caller (the page fetches the file, a test reads it from disk,
// the device has it in flash), nothing here touches a file or the page. A bad file
// comes back as a code, never a throw. Only one place's picture is ever unpacked, into the caller's buffer.
import {
  MAPFILE_MAGIC, MAPFILE_FORMAT, MAPFILE_CELLS_W, MAPFILE_CELLS_H, MAPFILE_CELLS, MAPFILE_TILES_W, MAPFILE_TILES_H, MAPFILE_SURVEY_SIDE,
  MAPFILE_SURVEY_N, MAPFILE_LEVELS, MAPFILE_SCALE, MAPFILE_OFFSETS, MAPFILE_AT_FORMAT, MAPFILE_AT_SEED, MAPFILE_AT_PICTURES_BYTES,
  MAPFILE_AT_TOLD, MAPFILE_AT_FLAG_X, MAPFILE_AT_FLAG_Y, MAPFILE_AT_SURVEY, MAPFILE_AT_OFFSET, MAPFILE_AT_LM_KIND, MAPFILE_AT_LM_X,
  MAPFILE_AT_LM_Y, MAPFILE_AT_NAME_AT, MAPFILE_HEADER, MAPFILE_NAME_MIN, MAPFILE_NAME_MAX,
} from '../data/mapfile.mjs';

export const MAPFILE_OK = 0;
export const MAPFILE_ERR_FORMAT = 1;     // not a file of this format: another magic, format or shape
export const MAPFILE_ERR_SIZE = 2;       // the file is shorter than its header says, or an offset points outside the pictures

// The record, made once: with ok 0 the map draws no land.
export function mapfile_new() {
  return {
    ok: 0, seed: 0, scale: Uint8Array.from(MAPFILE_SCALE),
    told: new Uint8Array(MAPFILE_CELLS), flag_x: new Uint8Array(MAPFILE_CELLS), flag_y: new Uint8Array(MAPFILE_CELLS),
    survey: new Uint8Array(MAPFILE_CELLS * MAPFILE_SURVEY_N), offset: new Uint32Array(MAPFILE_LEVELS * MAPFILE_OFFSETS),
    lm_kind: new Uint8Array(MAPFILE_CELLS), lm_x: new Uint8Array(MAPFILE_CELLS), lm_y: new Uint8Array(MAPFILE_CELLS),
    name_at: new Uint16Array(MAPFILE_OFFSETS), names: new Uint8Array(0), pictures: new Uint8Array(0),
  };
}

function number_at(bytes, at, n) {
  let v = 0;
  for (let i = n - 1; i >= 0; i--) v = v * 256 + bytes[at + i];
  return v;
}

// Is the shape the header names the one this reader draws?
function shape_ok(bytes) {
  for (let i = 0; i < MAPFILE_MAGIC.length; i++) if (bytes[i] !== MAPFILE_MAGIC[i]) return 0;
  if (number_at(bytes, MAPFILE_AT_FORMAT, 2) !== MAPFILE_FORMAT) return 0;
  const shape = [MAPFILE_CELLS_W, MAPFILE_CELLS_H, MAPFILE_TILES_W, MAPFILE_TILES_H, MAPFILE_SURVEY_SIDE, MAPFILE_LEVELS, ...MAPFILE_SCALE];
  for (let i = 0; i < shape.length; i++) if (bytes[6 + i] !== shape[i]) return 0;
  return 1;
}

// Does every offset of the table lie inside the pictures, and never run back?
function offsets_ok(map, pictures) {
  let last = 0;
  for (let i = 0; i < map.offset.length; i++) {
    if (map.offset[i] < last || map.offset[i] > pictures) return 0;
    last = map.offset[i];
  }
  return 1;
}

// Does every place's name start where the one before it ends or later, and the last entry give the names' length?
function name_at_ok(map, names_len) {
  if (map.name_at[MAPFILE_CELLS] !== names_len) return 0;
  for (let i = 1; i < MAPFILE_OFFSETS; i++) if (map.name_at[i] < map.name_at[i - 1]) return 0;
  return 1;
}

// Does every landmark stand on a tile of its place, and every name byte lie in 32 to 126?
function landmarks_ok(map) {
  for (let cell = 0; cell < MAPFILE_CELLS; cell++) {
    if (map.lm_kind[cell] !== 0 && (map.lm_x[cell] >= MAPFILE_TILES_W || map.lm_y[cell] >= MAPFILE_TILES_H)) return 0;
  }
  return map.names.every((byte) => byte >= MAPFILE_NAME_MIN && byte <= MAPFILE_NAME_MAX) ? 1 : 0;
}

// Reads the landmarks and their names (the header's tables and the names after it) into map. Returns MAPFILE_OK, MAPFILE_ERR_SIZE for a
// name that starts past the names or before the one ahead of it, or MAPFILE_ERR_FORMAT for a landmark outside its place or a name byte
// outside 32 to 126.
function landmarks_load(map, bytes, names_len) {
  for (let i = 0; i < MAPFILE_OFFSETS; i++) map.name_at[i] = number_at(bytes, MAPFILE_AT_NAME_AT + i * 2, 2);
  if (name_at_ok(map, names_len) === 0) return MAPFILE_ERR_SIZE;
  map.lm_kind.set(bytes.subarray(MAPFILE_AT_LM_KIND, MAPFILE_AT_LM_KIND + MAPFILE_CELLS));
  map.lm_x.set(bytes.subarray(MAPFILE_AT_LM_X, MAPFILE_AT_LM_X + MAPFILE_CELLS));
  map.lm_y.set(bytes.subarray(MAPFILE_AT_LM_Y, MAPFILE_AT_LM_Y + MAPFILE_CELLS));
  map.names = bytes.subarray(MAPFILE_HEADER, MAPFILE_HEADER + names_len);
  return landmarks_ok(map) === 1 ? MAPFILE_OK : MAPFILE_ERR_FORMAT;
}

// Copies the name of the place at `cell` into out (a caller's buffer of at least as many bytes as the name has). Returns the name's
// length in bytes: 0 for a place with no name.
export function mapfile_name(map, cell, out) {
  if (map.ok === 0) return 0;
  const from = map.name_at[cell];
  const length = map.name_at[cell + 1] - from;
  out.set(map.names.subarray(from, from + length));
  return length;
}

// Reads the file's bytes into map. Returns MAPFILE_OK, or MAPFILE_ERR_FORMAT or MAPFILE_ERR_SIZE with map.ok 0. A file of format 1 (no
// landmarks) is refused with MAPFILE_ERR_FORMAT.
export function mapfile_load(map, bytes) {
  map.ok = 0;
  if (bytes === null || bytes.length < MAPFILE_AT_TOLD) return MAPFILE_ERR_SIZE;
  if (shape_ok(bytes) === 0) return MAPFILE_ERR_FORMAT;
  if (bytes.length < MAPFILE_HEADER) return MAPFILE_ERR_SIZE;
  const names_len = number_at(bytes, MAPFILE_AT_NAME_AT + MAPFILE_CELLS * 2, 2);
  const pictures = number_at(bytes, MAPFILE_AT_PICTURES_BYTES, 4);
  if (bytes.length !== MAPFILE_HEADER + names_len + pictures) return MAPFILE_ERR_SIZE;
  for (let i = 0; i < map.offset.length; i++) map.offset[i] = number_at(bytes, MAPFILE_AT_OFFSET + i * 4, 4);
  if (offsets_ok(map, pictures) === 0) return MAPFILE_ERR_SIZE;
  map.seed = number_at(bytes, MAPFILE_AT_SEED, 4);
  map.told.set(bytes.subarray(MAPFILE_AT_TOLD, MAPFILE_AT_TOLD + MAPFILE_CELLS));
  map.flag_x.set(bytes.subarray(MAPFILE_AT_FLAG_X, MAPFILE_AT_FLAG_X + MAPFILE_CELLS));
  map.flag_y.set(bytes.subarray(MAPFILE_AT_FLAG_Y, MAPFILE_AT_FLAG_Y + MAPFILE_CELLS));
  map.survey.set(bytes.subarray(MAPFILE_AT_SURVEY, MAPFILE_AT_SURVEY + MAPFILE_CELLS * MAPFILE_SURVEY_N));
  const landmarks = landmarks_load(map, bytes, names_len);
  if (landmarks !== MAPFILE_OK) return landmarks;
  map.pictures = bytes.subarray(MAPFILE_HEADER + names_len);
  map.ok = 1;
  return MAPFILE_OK;
}

// Does the cell have a picture at the level?
export function mapfile_has(map, level, cell) {
  return map.ok === 1 && map.offset[level * MAPFILE_OFFSETS + cell + 1] > map.offset[level * MAPFILE_OFFSETS + cell] ? 1 : 0;
}

// One row of pairs (run, colour) read from `src` ({ bytes, at, end }: the picture's bytes, the next one to read and where the picture
// ends) into out at `row`, w wide. src.at moves to where the next row starts. Returns 1, or 0 when the pairs do not add up to the width.
function row_unpack(src, w, out, row) {
  let x = 0;
  while (x < w) {
    const run = src.bytes[src.at];
    if (src.at + 1 >= src.end || run === 0 || x + run > w) return 0;
    out.fill(src.bytes[src.at + 1], row + x, row + x + run);
    x += run;
    src.at += 2;
  }
  return 1;
}

// Unpacks the picture of the cell at the level into out (the level's width x height bytes, row by row). Returns 1, or 0 for a cell with no
// picture or a picture whose rows do not add up.
export function mapfile_place(map, level, cell, out) {
  if (mapfile_has(map, level, cell) === 0) return 0;
  const w = MAPFILE_TILES_W * map.scale[level];
  const h = MAPFILE_TILES_H * map.scale[level];
  const src = { bytes: map.pictures, at: map.offset[level * MAPFILE_OFFSETS + cell], end: map.offset[level * MAPFILE_OFFSETS + cell + 1] };
  for (let y = 0; y < h; y++) {
    if (src.at >= src.end) return 0;
    if (map.pictures[src.at] !== 0) { if (row_unpack(src, w, out, y * w) === 0) return 0; }
    else if (y > 0) { out.copyWithin(y * w, (y - 1) * w, y * w); src.at += 1; }   // 0: the row above again; the first row cannot be
    else return 0;
  }
  return src.at === src.end ? 1 : 0;
}

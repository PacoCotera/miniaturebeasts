import test from 'node:test';
import assert from 'node:assert/strict';
import { pack_picture, mappack_new, mappack_start, mappack_cell, mappack_bytes } from './map-pack.mjs';
import {
  MAPFILE_MAGIC, MAPFILE_FORMAT, MAPFILE_CELLS, MAPFILE_OFFSETS, MAPFILE_LEVELS, MAPFILE_SCALE, MAPFILE_TILES_W, MAPFILE_TILES_H,
  MAPFILE_SURVEY_N, MAPFILE_AT_SEED, MAPFILE_AT_PICTURES_BYTES, MAPFILE_AT_TOLD, MAPFILE_AT_FLAG_X, MAPFILE_AT_FLAG_Y, MAPFILE_AT_OFFSET,
  MAPFILE_HEADER, MAPFILE_AT_NAME_AT, MAPFILE_AT_LM_KIND, MAPFILE_AT_LM_X, MAPFILE_AT_LM_Y,
} from '../data/mapfile.mjs';

const u32 = (bytes, at) => bytes[at] + bytes[at + 1] * 256 + bytes[at + 2] * 65536 + bytes[at + 3] * 16777216;
const flat = (level, colour) => new Uint8Array(MAPFILE_TILES_W * MAPFILE_TILES_H * MAPFILE_SCALE[level] ** 2).fill(colour);
const entry = (colour) => ({
  told: 1, flag_x: 3, flag_y: 4, survey: new Uint8Array(MAPFILE_SURVEY_N).fill(colour), landmark: null,
  pic: [flat(0, colour), flat(1, colour), flat(2, colour)],
});

test('a row that repeats the one above is the byte 0, a new row is pairs of run and colour', () => {
  const out = new Uint8Array(32);
  const pic = Uint8Array.from([7, 7, 7, 8, 7, 7, 7, 8, 9, 9, 9, 9]);   // 4 wide, 3 rows: the second row repeats the first
  assert.equal(pack_picture(pic, 4, 3, out, 5), 5 + 4 + 1 + 2);
  assert.deepEqual(Array.from(out.subarray(5, 12)), [3, 7, 1, 8, 0, 4, 9]);
});

test('a run is never longer than 255', () => {
  const out = new Uint8Array(16);
  const wide = new Uint8Array(300).fill(4);
  assert.equal(pack_picture(wide, 300, 1, out, 0), 4);
  assert.deepEqual(Array.from(out.subarray(0, 4)), [255, 4, 45, 4]);
});

test('the file has its magic, format, seed, the flag and told by cell, and offsets that tile its pictures', () => {
  const m = mappack_new();
  mappack_start(m, 61);
  for (let cell = 0; cell < MAPFILE_CELLS; cell++) mappack_cell(m, cell === 5 ? null : entry(cell % 200 + 1));
  const bytes = Uint8Array.from(mappack_bytes(m));
  assert.deepEqual(Array.from(bytes.subarray(0, 4)), MAPFILE_MAGIC);
  assert.equal(bytes[4] + bytes[5] * 256, MAPFILE_FORMAT);
  assert.equal(u32(bytes, MAPFILE_AT_SEED), 61);
  assert.equal(bytes[MAPFILE_AT_TOLD + 4], 1);
  assert.equal(bytes[MAPFILE_AT_TOLD + 5], 0);
  assert.equal(bytes[MAPFILE_AT_FLAG_X + 7], 3);
  assert.equal(bytes[MAPFILE_AT_FLAG_Y + 7], 4);
  const pictures = u32(bytes, MAPFILE_AT_PICTURES_BYTES);
  const names = bytes[MAPFILE_AT_NAME_AT + MAPFILE_CELLS * 2] + bytes[MAPFILE_AT_NAME_AT + MAPFILE_CELLS * 2 + 1] * 256;
  assert.equal(bytes.length, MAPFILE_HEADER + names + pictures);
  const offset = (level, cell) => u32(bytes, MAPFILE_AT_OFFSET + (level * MAPFILE_OFFSETS + cell) * 4);
  assert.equal(offset(0, 0), 0);
  for (let level = 0; level < MAPFILE_LEVELS; level++) {
    for (let cell = 0; cell < MAPFILE_CELLS; cell++) assert.ok(offset(level, cell + 1) >= offset(level, cell));
    assert.equal(offset(level, 5), offset(level, 6), 'a cell with no place has a picture of no bytes');
    if (level > 0) assert.equal(offset(level, 0), offset(level - 1, MAPFILE_CELLS), 'a level starts where the one before ends');
  }
  assert.equal(offset(MAPFILE_LEVELS - 1, MAPFILE_CELLS), pictures);
});

test('a landmark is in the header by cell and its name is among the names; a name byte outside 32 to 126 is refused', () => {
  const m = mappack_new();
  mappack_start(m, 61);
  const named = (cell) => (cell === 2 ? { kind: 1, x: 5, y: 6, name: 'Windstep' } : null);
  for (let cell = 0; cell < MAPFILE_CELLS; cell++) mappack_cell(m, { ...entry(1), landmark: named(cell) });
  const bytes = Uint8Array.from(mappack_bytes(m));
  const header = (at, cell) => bytes[at + cell];
  assert.deepEqual([MAPFILE_AT_LM_KIND, MAPFILE_AT_LM_X, MAPFILE_AT_LM_Y].map((at) => header(at, 2)), [2, 5, 6]);
  assert.equal(header(MAPFILE_AT_LM_KIND, 3), 0);
  const at = (cell) => bytes[MAPFILE_AT_NAME_AT + cell * 2] + bytes[MAPFILE_AT_NAME_AT + cell * 2 + 1] * 256;
  assert.deepEqual([at(2), at(3), at(MAPFILE_CELLS)], [0, 8, 8]);
  assert.equal(String.fromCharCode(...bytes.subarray(MAPFILE_HEADER, MAPFILE_HEADER + 8)), 'Windstep');
  mappack_start(m, 61);
  assert.throws(() => mappack_cell(m, { ...entry(1), landmark: { kind: 0, x: 1, y: 1, name: 'Café' } }), /outside 32 to 126/);
});

test('the same places give the same bytes, a file after another one included', () => {
  const m = mappack_new();
  const make = (seed) => {
    mappack_start(m, seed);
    for (let cell = 0; cell < MAPFILE_CELLS; cell++) mappack_cell(m, entry(cell % 50 + 1));
    return Uint8Array.from(mappack_bytes(m));
  };
  const first = make(9);
  make(10);
  assert.deepEqual(make(9), first);
});

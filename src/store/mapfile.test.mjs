import test from 'node:test';
import assert from 'node:assert/strict';
import { mappack_new, mappack_start, mappack_cell, mappack_bytes, pack_picture } from '../land/map-pack.mjs';
import {
  mapfile_new, mapfile_load, mapfile_has, mapfile_place, mapfile_name, MAPFILE_OK, MAPFILE_ERR_FORMAT, MAPFILE_ERR_SIZE,
} from './mapfile.mjs';
import {
  MAPFILE_CELLS, MAPFILE_LEVELS, MAPFILE_SCALE, MAPFILE_TILES_W, MAPFILE_TILES_H, MAPFILE_HEADER, MAPFILE_AT_OFFSET,
  MAPFILE_AT_FORMAT, MAPFILE_AT_NAME_AT, MAPFILE_AT_LM_X,
} from '../data/mapfile.mjs';

const px = (level) => MAPFILE_TILES_W * MAPFILE_SCALE[level] * MAPFILE_TILES_H * MAPFILE_SCALE[level];
const PLACED = (cell) => cell % 7 !== 3;   // a land with a gap now and then
// two landmarks with a name, one without
const LANDMARKS = {
  5: { kind: 2, x: 4, y: 6, name: 'Cracked Stone' }, 6: { kind: 0, x: 23, y: 27, name: '' }, 40: { kind: 3, x: 1, y: 2, name: 'Reed Bank' },
};

// A picture that is a function of the cell, the level and the pixel, with rows that repeat and runs that vary.
function picture(level, cell) {
  const w = MAPFILE_TILES_W * MAPFILE_SCALE[level];
  const out = new Uint8Array(px(level));
  for (let i = 0; i < out.length; i++) out[i] = ((i % w) >> 3) * 5 + (((i / w) | 0) >> 2) % 3 + cell % 11 + level;
  return out;
}

function land_make(seed) {
  const m = mappack_new();
  mappack_start(m, seed);
  for (let cell = 0; cell < MAPFILE_CELLS; cell++) {
    if (!PLACED(cell)) { mappack_cell(m, null); continue; }
    const landmark = LANDMARKS[cell] ?? null;
    const pic = [0, 1, 2].map((level) => picture(level, cell));
    mappack_cell(m, { told: 1, flag_x: cell % 24, flag_y: cell % 28, landmark, pic });
  }
  return Uint8Array.from(mappack_bytes(m));
}

test('a land packed and read back is equal for every level and cell', () => {
  const bytes = land_make(61);
  const map = mapfile_new();
  assert.equal(mapfile_load(map, bytes), MAPFILE_OK);
  assert.equal(map.seed, 61);
  assert.equal(map.ok, 1);
  for (let level = 0; level < MAPFILE_LEVELS; level++) {
    const out = new Uint8Array(px(level));
    for (let cell = 0; cell < MAPFILE_CELLS; cell++) {
      assert.equal(mapfile_has(map, level, cell), PLACED(cell) ? 1 : 0);
      if (!PLACED(cell)) { assert.equal(mapfile_place(map, level, cell, out), 0); continue; }
      assert.equal(mapfile_place(map, level, cell, out), 1);
      assert.deepEqual(out, picture(level, cell), 'level ' + level + ' cell ' + cell);
    }
  }
  for (let cell = 0; cell < MAPFILE_CELLS; cell++) {
    assert.equal(map.told[cell], PLACED(cell) ? 1 : 0);
    assert.equal(map.flag_x[cell], PLACED(cell) ? cell % 24 : 0);
    assert.equal(map.flag_y[cell], PLACED(cell) ? cell % 28 : 0);
  }
});

test('a row equal to the row above is one byte, a run is at most 255 wide', () => {
  const out = new Uint8Array(64);
  const pic = Uint8Array.from([7, 7, 7, 8, 7, 7, 7, 8, 9, 9, 9, 9]);
  assert.equal(pack_picture(pic, 4, 3, out, 0), 4 + 1 + 2);
  assert.deepEqual(Array.from(out.subarray(0, 7)), [3, 7, 1, 8, 0, 4, 9]);
});

test('a wrong magic, a wrong format, a short file and an offset past the end are each refused', () => {
  const good = land_make(1);
  const map = mapfile_new();
  const wrong_magic = Uint8Array.from(good);
  wrong_magic[0] = 0x58;
  assert.equal(mapfile_load(map, wrong_magic), MAPFILE_ERR_FORMAT);
  assert.equal(map.ok, 0);
  const wrong_format = Uint8Array.from(good);
  wrong_format[MAPFILE_AT_FORMAT] = 1;   // a file of format 1
  assert.equal(mapfile_load(map, wrong_format), MAPFILE_ERR_FORMAT);
  wrong_format[MAPFILE_AT_FORMAT] = 2;   // a file of format 2, the one with the survey: refused, not read at the old offsets
  assert.equal(mapfile_load(map, wrong_format), MAPFILE_ERR_FORMAT);
  assert.equal(map.ok, 0);
  assert.equal(mapfile_load(map, good.subarray(0, MAPFILE_HEADER - 1)), MAPFILE_ERR_SIZE);
  assert.equal(mapfile_load(map, good.subarray(0, good.length - 1)), MAPFILE_ERR_SIZE);
  assert.equal(mapfile_load(map, null), MAPFILE_ERR_SIZE);
  const past = Uint8Array.from(good);
  past[MAPFILE_AT_OFFSET + 4 * 10 + 3] = 0x7f;   // an offset of two billion
  assert.equal(mapfile_load(map, past), MAPFILE_ERR_SIZE);
  assert.equal(mapfile_load(map, good), MAPFILE_OK);
});

test('a picture whose rows do not add up reads as no place, not a throw', () => {
  const good = land_make(1);
  const map = mapfile_new();
  assert.equal(mapfile_load(map, good), MAPFILE_OK);
  const cell = 0;
  const bad = Uint8Array.from(good);
  bad[MAPFILE_HEADER + map.names.length + map.offset[cell]] = 0;   // a first row that repeats the row above it
  const other = mapfile_new();
  assert.equal(mapfile_load(other, bad), MAPFILE_OK);
  assert.equal(mapfile_place(other, 0, cell, new Uint8Array(px(0))), 0);
});

test('two landmarks and their names are read back as packed; a place with no name has a name of no bytes', () => {
  const map = mapfile_new();
  assert.equal(mapfile_load(map, land_make(61)), MAPFILE_OK);
  const out = new Uint8Array(40);
  const name = (cell) => String.fromCharCode(...out.subarray(0, mapfile_name(map, cell, out)));
  assert.equal(name(5), 'Cracked Stone');
  assert.equal(name(40), 'Reed Bank');
  assert.equal(mapfile_name(map, 6, out), 0, 'a landmark with no name');
  assert.equal(mapfile_name(map, 0, out), 0, 'a place with no landmark');
  assert.deepEqual([map.lm_kind[5], map.lm_x[5], map.lm_y[5]], [3, 4, 6]);
  assert.deepEqual([map.lm_kind[40], map.lm_x[40], map.lm_y[40]], [4, 1, 2]);
  assert.deepEqual([map.lm_kind[6], map.lm_x[6], map.lm_y[6]], [1, 23, 27], 'kind 0 is stored as 1: 0 is for none');
  assert.equal(map.lm_kind[0], 0);
  assert.equal(map.names.length, 'Cracked Stone'.length + 'Reed Bank'.length);
});

test('a name that starts past the names, or a landmark outside its place, or a name byte outside 32 to 126 is refused', () => {
  const good = land_make(61);
  const map = mapfile_new();
  const past = Uint8Array.from(good);
  past[MAPFILE_AT_NAME_AT + 2 * 10 + 1] = 0x7f;   // the name of place 10 starts 32,000 bytes in, past the next place's
  assert.equal(mapfile_load(map, past), MAPFILE_ERR_SIZE);
  const outside = Uint8Array.from(good);
  outside[MAPFILE_AT_LM_X + 5] = MAPFILE_TILES_W;
  assert.equal(mapfile_load(map, outside), MAPFILE_ERR_FORMAT);
  const control = Uint8Array.from(good);
  control[MAPFILE_HEADER] = 7;
  assert.equal(mapfile_load(map, control), MAPFILE_ERR_FORMAT);
  assert.equal(map.ok, 0);
  assert.equal(mapfile_load(map, good), MAPFILE_OK);
});

test('a map with no file loaded has no pictures', () => {
  const map = mapfile_new();
  assert.equal(map.ok, 0);
  assert.equal(mapfile_has(map, 0, 0), 0);
  assert.equal(mapfile_place(map, 0, 0, new Uint8Array(px(0))), 0);
});

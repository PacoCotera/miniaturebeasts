import test from 'node:test';
import assert from 'node:assert/strict';
import { mappack_new, mappack_start, mappack_cell, mappack_bytes, pack_picture } from '../land/map-pack.mjs';
import { mapfile_new, mapfile_load, mapfile_has, mapfile_place, MAPFILE_OK, MAPFILE_ERR_FORMAT, MAPFILE_ERR_SIZE } from './mapfile.mjs';
import {
  MAPFILE_CELLS, MAPFILE_LEVELS, MAPFILE_SCALE, MAPFILE_TILES_W, MAPFILE_TILES_H, MAPFILE_SURVEY_N, MAPFILE_HEADER, MAPFILE_AT_OFFSET,
  MAPFILE_AT_FORMAT,
} from '../data/mapfile.mjs';

const px = (level) => MAPFILE_TILES_W * MAPFILE_SCALE[level] * MAPFILE_TILES_H * MAPFILE_SCALE[level];
const PLACED = (cell) => cell % 7 !== 3;   // a land with a gap now and then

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
    const survey = new Uint8Array(MAPFILE_SURVEY_N).map((_, i) => (cell + i) & 255);
    mappack_cell(m, { told: 1, flag_x: cell % 24, flag_y: cell % 28, survey, pic: [0, 1, 2].map((level) => picture(level, cell)) });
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
    assert.equal(map.survey[cell * MAPFILE_SURVEY_N + 2], PLACED(cell) ? (cell + 2) & 255 : 0);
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
  wrong_format[MAPFILE_AT_FORMAT] = 2;
  assert.equal(mapfile_load(map, wrong_format), MAPFILE_ERR_FORMAT);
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
  bad[MAPFILE_HEADER + map.offset[cell]] = 0;   // a first row that repeats the row above it
  const other = mapfile_new();
  assert.equal(mapfile_load(other, bad), MAPFILE_OK);
  assert.equal(mapfile_place(other, 0, cell, new Uint8Array(px(0))), 0);
});

test('a map with no file loaded has no pictures', () => {
  const map = mapfile_new();
  assert.equal(map.ok, 0);
  assert.equal(mapfile_has(map, 0, 0), 0);
  assert.equal(mapfile_place(map, 0, 0, new Uint8Array(px(0))), 0);
});

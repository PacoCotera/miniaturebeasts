// A small land for the tests of the map's drawing (render/map.test.mjs) and of look around (render/peek.test.mjs), made by the maker's own
// packer: every place of the 16 x 20 land has a picture at each level and is told, but one; a pixel of a picture is a number that tells
// where it is and the place, and the tables are made to move every colour on, so a pixel that went through one can be told. A file of
// exports with no test in it, as the src/land/*-fixture.test.mjs are.
import { mappack_new, mappack_start, mappack_cell, mappack_bytes } from '../land/map-pack.mjs';
import { mapfile_new, mapfile_load } from '../store/mapfile.mjs';
import { MAPFILE_CELLS, MAPFILE_TILES_W, MAPFILE_TILES_H, MAPFILE_SCALE, MAPFILE_SURVEY_N } from '../data/mapfile.mjs';

export const FLAG = 168;                // the flag's place: column 8, row 10
export const ABSENT = 134;              // a place of the reach window that the land has none of: column 6, row 8
export const FLAG_TILE = [2, 2];
export const LM_CELL = 169;             // the place beside the flag's, column 9 row 10, holds a landmark at tile (5, 6)
export const LM_TILE = [5, 6];
const SURVEY_BASE = 210;               // the survey a place of the file still carries (the game no longer draws from it)
export const told_table = Uint8Array.from({ length: 256 }, (_, c) => (c + 130) & 255);   // the set's told table: a colour for each pixel
export const fade = Uint8Array.from({ length: 256 }, (_, c) => (c + 7) & 255);   // and one that moves them to others
// The map art with every pixel of every piece clear, for a test that draws the marks' places and wants none of them seen.
export const mapart_clear = {
  w: Int32Array.from({ length: 11 }, () => 20), h: Int32Array.from({ length: 11 }, () => 20),
  pixels: Array.from({ length: 11 }, () => new Uint16Array(400).fill(256)),
};
export const told = (colour) => told_table[colour];   // a pixel of a picture as the map draws it where the land is told and not seen
export const TOLD_LOW = told(20);                     // the lowest and highest colour a pixel of a picture is drawn as
export const TOLD_HIGH = told(119);

// The picture of a place at a level: a pixel is a number that tells where it is and the place.
export const picture = (level, cell) => {
  const w = MAPFILE_TILES_W * MAPFILE_SCALE[level];
  return Uint8Array.from({ length: w * MAPFILE_TILES_H * MAPFILE_SCALE[level] }, (_, i) => 20 + ((i % w) + 3 * ((i / w) | 0) + cell) % 100);
};

// The land's map file, loaded.
export function land_make() {
  const m = mappack_new();
  mappack_start(m, 61);
  for (let cell = 0; cell < MAPFILE_CELLS; cell++) {
    if (cell === ABSENT) { mappack_cell(m, null); continue; }
    const survey = Uint8Array.from({ length: MAPFILE_SURVEY_N }, (_, b) => SURVEY_BASE + b);
    const landmark = cell === LM_CELL ? { kind: 2, x: LM_TILE[0], y: LM_TILE[1], name: 'Test Stone' } : null;
    const pic = [0, 1, 2].map((level) => picture(level, cell));
    mappack_cell(m, { told: 1, flag_x: FLAG_TILE[0], flag_y: FLAG_TILE[1], survey, landmark, pic });
  }
  const map = mapfile_new();
  mapfile_load(map, Uint8Array.from(mappack_bytes(m)));
  return map;
}

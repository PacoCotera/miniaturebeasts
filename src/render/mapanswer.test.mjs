// The map's answers on the small land of render/map-fixture.test.mjs: told land that is not seen is the pixel of the land's own 1 px
// picture through the told table, and a place the file has no picture for is the dark.
import test from 'node:test';
import assert from 'node:assert/strict';
import { answer_new, answer_bind, answer_survey, answer_dark } from './mapanswer.mjs';
import { land_make, told_table, fade, picture, FLAG, ABSENT } from './map-fixture.test.mjs';
import { mapfile_place } from '../store/mapfile.mjs';
import { MAPFILE_CELLS_W, MAPFILE_TILES_W, MAPFILE_TILES_H } from '../data/mapfile.mjs';

const answer = answer_new();
answer_bind(answer, { map: land_make(), map_place: mapfile_place, set: { told: told_table, fade }, realm: { col_ink: 1, col_night: 2 } });

const tile_x = (cell) => (cell % MAPFILE_CELLS_W) * MAPFILE_TILES_W;
const tile_y = (cell) => ((cell / MAPFILE_CELLS_W) | 0) * MAPFILE_TILES_H;

test('a told tile not seen is its 1 px picture\'s pixel through the told table, in every place asked in turn', () => {
  for (const cell of [FLAG, FLAG + 1, FLAG, 0]) {
    const pic = picture(2, cell);
    for (let ty = 0; ty < MAPFILE_TILES_H; ty++) {
      for (let tx = 0; tx < MAPFILE_TILES_W; tx++) {
        const colour = answer_survey(answer, tile_x(cell) + tx, tile_y(cell) + ty);
        assert.equal(colour, told_table[pic[ty * MAPFILE_TILES_W + tx]], 'place ' + cell + ' tile ' + tx + ', ' + ty);
      }
    }
  }
});

test('a place the file has no picture for is the dark', () => {
  const x = tile_x(ABSENT) + 3, y = tile_y(ABSENT) + 5;
  assert.equal(answer_survey(answer, x, y), answer_dark(answer, x, y));
});

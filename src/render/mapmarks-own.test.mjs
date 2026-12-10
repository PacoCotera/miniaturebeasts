// His own marks on the map (docs/map.md): each shape stands on the tile it was dropped on, at the reach and the whole land as its
// 20 px piece and at the close size as its 40 px piece, whatever layer is on, and the flag is drawn over it.
// Each piece is a solid square of its own colour, so a pixel says which piece stands there.
// Run: node --test src/render/mapmarks-own.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_make, FLAG, FLAG_TILE } from './map-fixture.test.mjs';
import { mapmarks_draw } from './mapmarks.mjs';
import { game_new } from '../state/game.mjs';
import { own_marks_put } from '../state/own-marks.mjs';
import { stones_new } from '../state/stones.mjs';
import { VIEW_W, VIEW_H } from '../data/walk.mjs';
import {
  MAP_SIZE_REACH, MAP_SIZE_WHOLE, MAP_SIZE_CLOSE, MAPPIECES, MAPPIECE_NAME, MAPPIECE_MARK_20, MAPPIECE_MARK_40, MAPPIECE_FLAG_20,
  MAP_SHOW, MARK_SHAPES,
} from '../data/map.mjs';

const side_of = (piece) => (MAPPIECE_NAME[piece].endsWith('_40') ? 40 : 20);
const colour_of = (piece) => 100 + piece;
const mapart = {
  widths: Int32Array.from({ length: MAPPIECES }, (_, piece) => side_of(piece)),
  heights: Int32Array.from({ length: MAPPIECES }, (_, piece) => side_of(piece)),
  pixels: Array.from({ length: MAPPIECES }, (_, piece) => new Uint16Array(side_of(piece) ** 2).fill(colour_of(piece))),
};
const loaded = { map: land_make(), mapart };
const SCALE = { [MAP_SIZE_REACH]: 3, [MAP_SIZE_WHOLE]: 1, [MAP_SIZE_CLOSE]: 8 };
const LEFT = 20, TOP = 20;

function draw(game, size, layers = MAP_SHOW[0]) {
  const view = new Uint8Array(VIEW_W * VIEW_H);
  const win = { x: LEFT, y: TOP, scale: SCALE[size], col: FLAG % 16, row: (FLAG / 16) | 0, cols: 2, rows: 1 };
  mapmarks_draw(view, loaded, game, win, { size, layers });
  return view;
}

function game_make(start_cell = FLAG) {
  const game = game_new();
  game.start_cell = start_cell;
  game.world = { stones: stones_new() };
  return game;
}

const middle = (size, place, tx, ty) => [
  LEFT + place * 24 * SCALE[size] + tx * SCALE[size] + (SCALE[size] >> 1), TOP + ty * SCALE[size] + (SCALE[size] >> 1),
];

test('each shape stands on its tile at all three sizes, the 20 px piece on the map and the 40 px piece at the close size', () => {
  for (let shape = 0; shape < MARK_SHAPES; shape++) {
    const game = game_make(0);                                      // a start place off the window: no flag over the piece counted
    own_marks_put(game.own_marks, FLAG, 8, 24, shape);
    for (const size of [MAP_SIZE_REACH, MAP_SIZE_WHOLE, MAP_SIZE_CLOSE]) {
      const piece = size === MAP_SIZE_CLOSE ? MAPPIECE_MARK_40 + 2 * shape : MAPPIECE_MARK_20 + 2 * shape;
      const view = draw(game, size);
      const [x, y] = middle(size, 0, 8, 24);
      assert.equal(view[y * VIEW_W + x], colour_of(piece), 'shape ' + shape + ' size ' + size);
      assert.equal(view.filter((pixel) => pixel === colour_of(piece)).length, side_of(piece) ** 2, 'one piece, whole');
    }
  }
});

test('a mark is drawn with every layer off, and only in the place it was dropped in', () => {
  const game = game_make();
  own_marks_put(game.own_marks, FLAG, 14, 20, 0);
  const view = draw(game, MAP_SIZE_REACH, 0);
  assert.equal(view.filter((pixel) => pixel === colour_of(MAPPIECE_MARK_20)).length, 400);
  const [x, y] = middle(MAP_SIZE_REACH, 1, 14, 20);
  assert.notEqual(view[y * VIEW_W + x], colour_of(MAPPIECE_MARK_20), 'not in the place beside it');
});

test('the flag is drawn over a mark that stands on its tile', () => {
  const game = game_make();
  own_marks_put(game.own_marks, FLAG, FLAG_TILE[0], FLAG_TILE[1], 1);
  const [x, y] = middle(MAP_SIZE_REACH, 0, FLAG_TILE[0], FLAG_TILE[1]);
  assert.equal(draw(game, MAP_SIZE_REACH)[y * VIEW_W + x], colour_of(MAPPIECE_FLAG_20));
});

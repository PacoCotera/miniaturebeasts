// Tests of where a named Loika keeps (render/mapmarks.mjs): a ring on each haunt she was read keeping by day at the reach and the close
// size, none at the whole land; her bed is the bed piece at the reach and the close size and a 6 px pip in the place's mark row at the
// whole land. Run: node --test src/render/mapmarks-keeps.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_make, FLAG } from './map-fixture.test.mjs';
import { mapmarks_draw } from './mapmarks.mjs';
import { game_new } from '../state/game.mjs';
import { her_keep_put, her_keep_place } from '../state/her.mjs';
import { stones_new } from '../state/stones.mjs';
import { VIEW_W, VIEW_H } from '../data/walk.mjs';
import { HINT_BED, HINT_GROVE, HINT_REED } from '../data/diet.mjs';
import {
  MAP_SIZE_REACH, MAP_SIZE_WHOLE, MAP_SIZE_CLOSE, MAPPIECES, MAP_SHOW, MAPPIECE_KEEPS_20, MAPPIECE_KEEPS_40, MAPPIECE_BED_20,
  MAPPIECE_BED_40, MAPPIECE_BED_PIP_6, MAPROW_INSET,
} from '../data/map.mjs';

const LEFT = 20, TOP = 20;
const SCALE = { [MAP_SIZE_REACH]: 3, [MAP_SIZE_WHOLE]: 1, [MAP_SIZE_CLOSE]: 8 };
const ID = 41;
const PART_DAWN = 0, PART_MIDDAY = 2, PART_NIGHT = 5;       // the parts of the day, by their numbers in data/day.mjs
const SIDE = (piece) => (piece === MAPPIECE_BED_PIP_6 ? 6 : piece === MAPPIECE_KEEPS_40 || piece === MAPPIECE_BED_40 ? 40 : 20);
const colour_of = (piece) => 100 + piece;                  // a piece's pixels are all this colour
const mapart = {
  widths: Int32Array.from({ length: MAPPIECES }, (_, piece) => SIDE(piece)),
  heights: Int32Array.from({ length: MAPPIECES }, (_, piece) => SIDE(piece)),
  pixels: Array.from({ length: MAPPIECES }, (_, piece) => new Uint16Array(SIDE(piece) ** 2).fill(colour_of(piece))),
};
const loaded = { map: land_make(), mapart };
const count = (view, colour) => view.reduce((total, pixel) => total + (pixel === colour ? 1 : 0), 0);
const at = (view, x, y) => view[y * VIEW_W + x];

function game_make() {
  const game = game_new();
  game.start_cell = FLAG + 2;   // the flag stands out of the window, so its piece never covers a mark
  game.world = { stones: stones_new() };
  return game;
}

function draw(game, size) {
  const view = new Uint8Array(VIEW_W * VIEW_H);
  const win = { x: LEFT, y: TOP, scale: SCALE[size], col: FLAG % 16, row: (FLAG / 16) | 0, cols: 1, rows: 1 };
  mapmarks_draw(view, loaded, game, win, { size, layers: MAP_SHOW[0] });
  return view;
}

const middle = (size, tx, ty) => [LEFT + tx * SCALE[size] + (SCALE[size] >> 1), TOP + ty * SCALE[size] + (SCALE[size] >> 1)];

test('a haunt she keeps by day is the keeps piece on its tile at the reach and the close size, and not at the whole land', () => {
  const game = game_make();
  her_keep_put(game.her, ID, PART_MIDDAY, 12 * 256 + 9, HINT_GROVE);
  her_keep_place(game.her, ID, FLAG);
  for (const [size, piece] of [[MAP_SIZE_REACH, MAPPIECE_KEEPS_20], [MAP_SIZE_CLOSE, MAPPIECE_KEEPS_40]]) {
    const view = draw(game, size);
    assert.equal(at(view, ...middle(size, 9, 12)), colour_of(piece));
    assert.equal(count(view, colour_of(piece)), SIDE(piece) ** 2);
  }
  const whole = draw(game, MAP_SIZE_WHOLE);
  assert.equal(count(whole, colour_of(MAPPIECE_KEEPS_20)) + count(whole, colour_of(MAPPIECE_KEEPS_40)), 0);
});

test('each haunt of her day is marked, her bed is not a haunt, and a Loika whose haunts lie in another place is not drawn', () => {
  const game = game_make();
  her_keep_put(game.her, ID, PART_DAWN, 5 * 256 + 3, HINT_REED);
  her_keep_put(game.her, ID, PART_MIDDAY, 12 * 256 + 18, HINT_GROVE);
  her_keep_put(game.her, ID, PART_NIGHT, 20 * 256 + 4, HINT_BED);
  her_keep_place(game.her, ID, FLAG);
  assert.equal(count(draw(game, MAP_SIZE_REACH), colour_of(MAPPIECE_KEEPS_20)), 2 * 400);
  her_keep_place(game.her, ID, FLAG + 1);
  assert.equal(count(draw(game, MAP_SIZE_REACH), colour_of(MAPPIECE_KEEPS_20)), 0);
});

test('her bed is the bed piece at the reach and the close size and a pip at the place\'s bottom left at the whole land', () => {
  const game = game_make();
  her_keep_put(game.her, ID, PART_NIGHT, 20 * 256 + 4, HINT_BED);
  her_keep_place(game.her, ID, FLAG);
  for (const [size, piece] of [[MAP_SIZE_REACH, MAPPIECE_BED_20], [MAP_SIZE_CLOSE, MAPPIECE_BED_40]]) {
    const view = draw(game, size);
    assert.equal(at(view, ...middle(size, 4, 20)), colour_of(piece));
    assert.equal(count(view, colour_of(MAPPIECE_BED_PIP_6)), 0, 'no pip at this size');
  }
  const whole = draw(game, MAP_SIZE_WHOLE);
  assert.equal(count(whole, colour_of(MAPPIECE_BED_20)), 0, 'no 20 px bed at the whole land');
  assert.equal(count(whole, colour_of(MAPPIECE_BED_PIP_6)), 36);
  const bottom = TOP + 28 * SCALE[MAP_SIZE_WHOLE] - MAPROW_INSET - 6;
  assert.equal(at(whole, LEFT + MAPROW_INSET, bottom), colour_of(MAPPIECE_BED_PIP_6));
});

test('the pip stands clear of the cursor\'s 2 px frame: 2 px of the place\'s edge between them', () => {
  const game = game_make();
  her_keep_put(game.her, ID, PART_NIGHT, 20 * 256 + 4, HINT_BED);
  her_keep_place(game.her, ID, FLAG);
  const whole = draw(game, MAP_SIZE_WHOLE);
  const pip = colour_of(MAPPIECE_BED_PIP_6);
  const edge = TOP + 28 * SCALE[MAP_SIZE_WHOLE];
  for (let y = TOP; y < edge; y++) {
    for (let x = LEFT; x < LEFT + 28 * SCALE[MAP_SIZE_WHOLE]; x++) {
      if (at(whole, x, y) === pip) assert.ok(x >= LEFT + 4 && y < edge - 4, `pip pixel (${x}, ${y}) inside the 4 px of the place's edge`);
    }
  }
});
